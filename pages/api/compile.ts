import handler from '../../api/compile.js';
export default handler;
export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 30 };
