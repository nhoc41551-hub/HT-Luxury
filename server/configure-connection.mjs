import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function backendOrigin(value) {
  let url;
  try { url = new URL(String(value).trim()); } catch { throw new Error('URL backend khong hop le.'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('Nhap URL goc HTTPS cua backend (khong co duong dan, mat khau hay tham so).');
  }
  if (url.hostname.endsWith('.github.io')) throw new Error('GitHub Pages khong chay API. Hay trien khai may chu Node truoc.');
  return url.origin;
}

export function frontendOrigin(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Origin frontend chi gom giao thuc va ten mien, vd https://nhoc41551-hub.github.io');
  }
  return url.origin;
}

export async function verifyBackend(api, frontend, fetchImpl = fetch) {
  const response = await fetchImpl(api + '/api/catalog', {headers:{Origin:frontend}, signal:AbortSignal.timeout(30000)});
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.products) || !data.products.length || !data.settings) {
    throw new Error('May chu chua co API TH luxsury /api/catalog. Khong thay doi cau hinh.');
  }
  if (!data.settings.checkoutEnabled && !data.settings.acceptOrderRequests) {
    throw new Error('May chu dang tat nhan don. Vao /admin > Thiet lap de bat nhan yeu cau dat hang.');
  }
  if (api !== frontend) {
    const preflight = await fetchImpl(api + '/api/orders', {method:'OPTIONS', headers:{Origin:frontend,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-order-token'}, signal:AbortSignal.timeout(30000)});
    const allowed = preflight.headers.get('access-control-allow-headers')?.toLowerCase().split(',').map(value=>value.trim()) || [];
    if (response.headers.get('access-control-allow-origin') !== frontend || !preflight.ok ||
        preflight.headers.get('access-control-allow-origin') !== frontend ||
        preflight.headers.get('access-control-allow-credentials') !== 'true' ||
        !preflight.headers.get('access-control-allow-methods')?.split(',').map(value=>value.trim()).includes('POST') ||
        !allowed.includes('content-type') || !allowed.includes('x-order-token')) {
      throw new Error('CORS chua cho phep frontend. Tren hosting, dat ALLOWED_ORIGINS=' + frontend + ' roi khoi dong lai backend.');
    }
  }
  return data;
}

export async function configureConnection(root, apiUrl, frontendUrl, fetchImpl = fetch) {
  const api = backendOrigin(apiUrl), frontend = frontendOrigin(frontendUrl);
  const data = await verifyBackend(api, frontend, fetchImpl);
  const file = resolve(root, 'js/store-config.js');
  const original = await readFile(file, 'utf8');
  const setting = /apiBaseUrl:\s*(?:'[^']*'|"[^"]*")/;
  if (!setting.test(original)) throw new Error('Khong tim thay apiBaseUrl trong js/store-config.js.');
  const updated = original.replace(setting, () => 'apiBaseUrl: ' + JSON.stringify(api));
  await writeFile(file, updated, 'utf8');
  return {api, frontend, requestsOnly:!data.settings.checkoutEnabled};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const result = await configureConnection(resolve(import.meta.dirname, '..'), process.argv[2], process.argv[3] || 'https://nhoc41551-hub.github.io');
    console.log('Da kiem tra API va CORS. Da cap nhat frontend: ' + result.api);
    if (result.requestsOnly) console.log('Dang nhan don cho shop xac nhan hang/gia. Chua yeu cau khach chuyen tien.');
    console.log('Quan tri don hang: ' + result.api + '/admin');
  } catch (error) {
    console.error('Khong the ket noi: ' + error.message);
    process.exitCode = 1;
  }
}
