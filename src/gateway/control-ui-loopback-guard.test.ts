import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";

// Mock the subsystem logger module
const mockWarn = vi.fn();
vi.mock("../logging/subsystem.js", () => ({
    createSubsystemLogger: () => ({
        warn: mockWarn,
        info: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
        child: vi.fn(() => ({
            warn: mockWarn,
            info: vi.fn(),
            error: vi.fn(),
            debug: vi.fn(),
        })),
    }),
}));

import { createControlUiLoopbackGuard } from "./control-ui-loopback-guard.js";

function mockRequest(remoteAddress: string | undefined): IncomingMessage {
    return {
        socket: { remoteAddress },
    } as unknown as IncomingMessage;
}

function mockResponse(): ServerResponse & { endCalled: boolean; statusCode: number } {
    const res = {
        statusCode: 200,
        endCalled: false,
        setHeader: vi.fn(),
        end: vi.fn().mockImplementation(function (this: { endCalled: boolean }) {
            this.endCalled = true;
        }),
    };
    return res as unknown as ServerResponse & { endCalled: boolean; statusCode: number };
}

describe("createControlUiLoopbackGuard", () => {
    beforeEach(() => {
        mockWarn.mockClear();
    });

    afterEach(() => {
        mockWarn.mockClear();
    });

    describe("default mode (warn only)", () => {
        it("allows requests from 127.0.0.1 without warning", () => {
            const guard = createControlUiLoopbackGuard();
            const req = mockRequest("127.0.0.1");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).not.toHaveBeenCalled();
            expect(res.endCalled).toBe(false);
        });

        it("allows requests from ::1 without warning", () => {
            const guard = createControlUiLoopbackGuard();
            const req = mockRequest("::1");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).not.toHaveBeenCalled();
        });

        it("allows requests from ::ffff:127.0.0.1 without warning", () => {
            const guard = createControlUiLoopbackGuard();
            const req = mockRequest("::ffff:127.0.0.1");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).not.toHaveBeenCalled();
        });

        it("warns but allows requests from external IPs", () => {
            const guard = createControlUiLoopbackGuard();
            const req = mockRequest("203.0.113.50");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).toHaveBeenCalledWith(
                expect.stringContaining("Control UI accessed from non-loopback address"),
            );
            expect(mockWarn).toHaveBeenCalledWith(expect.stringContaining("203.0.113.50"));
            expect(res.endCalled).toBe(false);
        });

        it("warns but allows requests from private network IPs", () => {
            const guard = createControlUiLoopbackGuard();
            const req = mockRequest("192.168.1.100");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).toHaveBeenCalled();
        });
    });

    describe("strict mode", () => {
        it("allows requests from 127.0.0.1", () => {
            const guard = createControlUiLoopbackGuard({ strict: true });
            const req = mockRequest("127.0.0.1");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(true);
            expect(mockWarn).not.toHaveBeenCalled();
            expect(res.endCalled).toBe(false);
        });

        it("rejects requests from external IPs with 403", () => {
            const guard = createControlUiLoopbackGuard({ strict: true });
            const req = mockRequest("203.0.113.50");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(false);
            expect(res.statusCode).toBe(403);
            expect(res.endCalled).toBe(true);
            expect(mockWarn).toHaveBeenCalled();
        });

        it("rejects requests from private network IPs with 403", () => {
            const guard = createControlUiLoopbackGuard({ strict: true });
            const req = mockRequest("192.168.1.100");
            const res = mockResponse();

            const result = guard(req, res);

            expect(result.allowed).toBe(false);
            expect(res.statusCode).toBe(403);
        });
    });

    it("handles undefined remote address", () => {
        const guard = createControlUiLoopbackGuard();
        const req = mockRequest(undefined);
        const res = mockResponse();

        const result = guard(req, res);

        expect(result.allowed).toBe(true);
        expect(mockWarn).toHaveBeenCalledWith(expect.stringContaining("<unknown>"));
    });
});
