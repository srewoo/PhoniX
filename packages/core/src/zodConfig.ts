import { z } from 'zod';

// Zod 4 probes `new Function('')` on first parse to enable its JIT. Under our content security policy
// (no 'unsafe-eval', in the web build and the extension) that probe logs a CSP violation to the console.
// Turning the JIT off keeps the console clean and costs nothing at our tiny schema sizes.
z.config({ jitless: true });
