import { Request, Response, NextFunction } from 'express';

function cleanValue(val: unknown): unknown {
  if (typeof val === 'string') {
    return val.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
  }
  if (Array.isArray(val)) {
    return val.map(cleanValue);
  }
  if (val && typeof val === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      // Prevent NoSQL operator injection ($gt, $ne, etc.) and prototype pollution
      if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor') {
        continue;
      }
      cleaned[k] = cleanValue(v);
    }
    return cleaned;
  }
  return val;
}

export const sanitizeRequest = (req: Request, _res: Response, next: NextFunction): void => {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = cleanValue(req.query) as Request['query'];
  }
  next();
};
