import handler from '../../api/app.js';
export default handler;
export const config = { api: { bodyParser: { sizeLimit: '1mb' } }, maxDuration: 300 };
