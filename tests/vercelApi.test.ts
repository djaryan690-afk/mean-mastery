import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let server: http.Server;
let baseUrl: string;
let tempDataDir: string;
let handler: (req: http.IncomingMessage, res: http.ServerResponse) => unknown;

beforeAll(async () => {
  tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mean-mastery-vercel-test-'));
  process.env.DATA_DIR = tempDataDir;
  process.env.JWT_SECRET = 'vercel-test-jwt-secret-key-at-least-32-chars';
  process.env.TEACHER_INVITE_CODE = '2026';

  const mod = await import('../api/index.ts');
  handler = mod.default;

  server = http.createServer((req, res) => {
    handler(req, res);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  try {
    fs.rmSync(tempDataDir, { recursive: true, force: true });
  } catch {
    // Windows retains SQLite WAL lock until the test worker process exits
  }
});

describe('Vercel Serverless API Handler & Routing', () => {
  it('routes /api/* to api/index and never rewrites /api/* to index.html in vercel.json', () => {
    const vercelConfig = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '..', 'vercel.json'), 'utf8')
    ) as { rewrites: Array<{ source: string; destination: string }> };

    const apiRewrite = vercelConfig.rewrites.find((r) => r.source.startsWith('/api/'));
    const spaRewrite = vercelConfig.rewrites.find((r) => r.destination === '/index.html');

    expect(apiRewrite).toEqual({ source: '/api/(.*)', destination: '/api/index' });
    expect(spaRewrite).toBeDefined();
    // Ensure SPA catch-all does NOT match /api/auth/student-login
    const spaRegex = new RegExp(`^${spaRewrite!.source}$`);
    expect(spaRegex.test('/api/auth/student-login')).toBe(false);
    expect(spaRegex.test('/login')).toBe(true);
    expect(spaRegex.test('/dashboard')).toBe(true);
  });

  it('handles POST /api/auth/student-login via Vercel handler with valid and invalid payloads (never 405)', async () => {
    // Missing class_semester -> 400 Bad Request (not 405)
    const invalidResp = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roll_number: 'BCA26-101', class_semester: '' }),
    });
    expect(invalidResp.status).toBe(400);
    const invalidData = (await invalidResp.json()) as { error: string };
    expect(invalidData.error).toContain('required');

    // Valid student login -> 200 OK with JWT & profile
    const validResp = await fetch(`${baseUrl}/api/auth/student-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roll_number: 'BCA26-101', class_semester: 'BCA Sem 2' }),
    });
    expect(validResp.status).toBe(200);
    const validData = (await validResp.json()) as {
      token: string;
      profile: { roll_number: string; class_semester: string; role: string };
    };
    expect(validData.token).toBeTruthy();
    expect(validData.profile.roll_number).toBe('BCA26-101');
    expect(validData.profile.class_semester).toBe('BCA Sem 2');
    expect(validData.profile.role).toBe('student');

    // Verify returned JWT works on authenticated route /api/auth/me
    const meResp = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${validData.token}` },
    });
    expect(meResp.status).toBe(200);

    // Verify invalid teacher key returns 401 (not 405) and valid key 2026 returns 200
    const badTeacherResp = await fetch(`${baseUrl}/api/auth/teacher-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_key: 'INVALID-KEY' }),
    });
    expect(badTeacherResp.status).toBe(401);

    const goodTeacherResp = await fetch(`${baseUrl}/api/auth/teacher-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ access_key: '2026' }),
    });
    expect(goodTeacherResp.status).toBe(200);
  });

  it('supports Vercel pre-parsed req.body without hanging on express.json()', async () => {
    const preParsedServer = http.createServer((req, res) => {
      (req as http.IncomingMessage & { body?: unknown }).body = {
        roll_number: 'BCA26-202',
        class_semester: 'BCA Sem 4',
      };
      handler(req, res);
    });

    await new Promise<void>((resolve) => {
      preParsedServer.listen(0, '127.0.0.1', () => resolve());
    });
    try {
      const addr = preParsedServer.address() as AddressInfo;
      const resp = await fetch(`http://127.0.0.1:${addr.port}/api/auth/student-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      expect(resp.status).toBe(200);
      const data = (await resp.json()) as { profile: { roll_number: string } };
      expect(data.profile.roll_number).toBe('BCA26-202');
    } finally {
      await new Promise<void>((resolve) => preParsedServer.close(() => resolve()));
    }
  });

  it('verifies frontend apiFetch sends POST /api/auth/student-login against the live Vercel handler', async () => {
    const originalFetch = globalThis.fetch;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const target =
        typeof input === 'string' && input.startsWith('/') ? `${baseUrl}${input}` : input;
      return originalFetch(target as RequestInfo | URL, init);
    });

    try {
      const { apiFetch } = await import('../src/lib/api.ts');
      const result = await apiFetch<{
        token: string;
        profile: { roll_number: string; class_semester: string };
      }>('/api/auth/student-login', {
        method: 'POST',
        body: { roll_number: 'BCA26-303', class_semester: 'BCA Sem 1' },
      });

      expect(result.token).toBeTruthy();
      expect(result.profile.roll_number).toBe('BCA26-303');
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/auth/student-login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ roll_number: 'BCA26-303', class_semester: 'BCA Sem 1' }),
        })
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('verifies frontend LoginPage submits POST /api/auth/student-login and navigates to /dashboard', async () => {
    const originalFetch = globalThis.fetch;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const target =
        typeof input === 'string' && input.startsWith('/') ? `${baseUrl}${input}` : input;
      return originalFetch(target as RequestInfo | URL, init);
    });

    // Mock canvas & matchMedia for jsdom LoginPage render
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      const { AuthProvider } = await import('../src/context/AuthContext.tsx');
      const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
      const { ToastProvider } = await import('../src/context/ToastContext.tsx');
      const { LoginPage } = await import('../src/pages/LoginPage.tsx');

      localStorage.clear();

      render(
        createElement(
          ThemeProvider,
          null,
          createElement(
            ToastProvider,
            null,
            createElement(
              AuthProvider,
              null,
              createElement(
                MemoryRouter,
                { initialEntries: ['/login'] },
                createElement(
                  Routes,
                  null,
                  createElement(Route, { path: '/login', element: createElement(LoginPage) }),
                  createElement(Route, {
                    path: '/dashboard',
                    element: createElement('div', null, 'STUDENT_DASHBOARD_REACHED'),
                  })
                )
              )
            )
          )
        )
      );

      fireEvent.change(screen.getByLabelText(/Roll Number/i), {
        target: { value: 'BCA26-404' },
      });
      fireEvent.change(screen.getByLabelText(/Class \/ Semester/i), {
        target: { value: 'BCA Sem 4' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Enter MEAN MASTERY/i }));

      await waitFor(() => {
        expect(screen.getByText('STUDENT_DASHBOARD_REACHED')).toBeTruthy();
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/auth/student-login',
        expect.objectContaining({ method: 'POST' })
      );
    } finally {
      fetchSpy.mockRestore();
      localStorage.clear();
    }
  });
});
