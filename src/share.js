import { SUPABASE } from './config.js';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export const isShareEnabled = () => Boolean(SUPABASE.url && SUPABASE.key);

// 스키마의 id_format 제약(^[a-z0-9]{10}$)과 반드시 일치해야 한다.
export function newShareId() {
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

const headers = () => ({
  apikey: SUPABASE.key,
  Authorization: `Bearer ${SUPABASE.key}`,
  'Content-Type': 'application/json',
});

// 답을 주지 않는 서버를 끝없이 기다리면 앱 시작과 공유 버튼이 멈춘다.
const TIMEOUT_MS = 8000;

// 공개 갤러리 목록은 제거했다: 익명 삽입 제목이 검수 없이 학생에게 노출되는 경로였다.
// 공유 계층의 모든 함수는 예외를 밖으로 던지지 않는다.
// 네트워크 없음 / 프로젝트 일시정지 / 키 미설정은 전부 정상적인 폴백 상황이다.
const rpc = (name, body, fetchImpl) => fetchImpl(`${SUPABASE.url}/rest/v1/rpc/${name}`, {
  method: 'POST', headers: headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
});

// 표는 직접 열지 않고 supabase/short_links.sql의 함수로만 읽고 쓴다.
export async function putShared(payload, title = '', { fetchImpl = fetch } = {}) {
  if (!isShareEnabled()) return null;
  const id = newShareId();
  try {
    const res = await rpc('put_shared', { p_id: id, p_payload: payload, p_title: title.slice(0, 80) }, fetchImpl);
    return res.ok ? id : null;
  } catch { return null; }
}

export async function getShared(id, { fetchImpl = fetch } = {}) {
  if (!isShareEnabled() || !/^[a-z0-9]{10}$/.test(id)) return null;
  try {
    const res = await rpc('get_shared', { p_id: id }, fetchImpl);
    if (!res.ok) return null;
    const rows = await res.json();
    return rows[0] ?? null;
  } catch { return null; }
}
