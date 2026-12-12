import { z } from "zod";

// Load this module before constructing any browser schemas. The preview's
// script policy rules out code generation, including feature probes.
z.config({ jitless: true });
