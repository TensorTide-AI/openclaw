import type { IncomingMessage, ServerResponse } from "node:http";
import { createSubsystemLogger } from "../logging/subsystem.js";
import { isLoopbackAddress } from "./net.js";

const log = createSubsystemLogger("gateway/control-ui");

export type ControlUiLoopbackGuardOptions = {
  /**
   * If true, reject non-loopback requests with HTTP 403.
   * If false (default), log a warning but allow the request.
   */
  strict?: boolean;
};

/**
 * Creates middleware that guards Control UI requests.
 * - Always logs a warning for non-loopback requests
 * - In strict mode, rejects with HTTP 403
 * - In default mode, allows the request after warning
 */
export function createControlUiLoopbackGuard(opts: ControlUiLoopbackGuardOptions = {}) {
  const strict = opts.strict ?? false;

  return function controlUiLoopbackGuard(
    req: IncomingMessage,
    res: ServerResponse,
  ): { allowed: boolean } {
    const remoteAddress = req.socket.remoteAddress;
    if (isLoopbackAddress(remoteAddress)) {
      return { allowed: true };
    }

    log.warn(
      `Control UI accessed from non-loopback address: ${remoteAddress ?? "<unknown>"}. ` +
        "The Control UI should not be exposed on public networks.",
    );

    if (strict) {
      res.statusCode = 403;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Forbidden: Control UI is only accessible from localhost.");
      return { allowed: false };
    }

    return { allowed: true };
  };
}
