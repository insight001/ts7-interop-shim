// Legacy pre-esModuleInterop import style: namespace import, then CALL it.
// Under TS7 (esModuleInterop forced true) this errors at compile time (TS2349)
// and crashes at runtime — unless the interop shim is preloaded.
import * as express from 'express';

const app = express();
app.get('/x', (req: express.Request, res: express.Response) => { res.send('ok'); });

// Property access and type usage were never the problem — only call/construct sites.
console.log('express() ->', typeof app, '| express.static ->', typeof express.static);
