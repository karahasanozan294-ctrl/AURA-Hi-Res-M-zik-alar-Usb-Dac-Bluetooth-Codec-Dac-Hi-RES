/**
 * Converts SRT, VTT, or ASS/SSA subtitle text into a browser-compatible WebVTT Blob URL.
 */
export function convertSubtitleTextToVttUrl(rawText: string, fileName = ''): string | null {
  if (!rawText || !rawText.trim()) return null;
  const clean = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lower = fileName.toLowerCase();

  let vttContent = '';

  if (clean.trimStart().startsWith('WEBVTT') || lower.endsWith('.vtt')) {
    vttContent = clean.trimStart().startsWith('WEBVTT') ? clean : `WEBVTT\n\n${clean}`;
  } else if (lower.endsWith('.ass') || lower.endsWith('.ssa') || /^Dialogue:/m.test(clean)) {
    const lines = clean.split('\n');
    const cues: string[] = [];
    for (const line of lines) {
      if (!line.startsWith('Dialogue:')) continue;
      const parts = line.slice('Dialogue:'.length).split(',');
      if (parts.length < 10) continue;
      const start = normalizeAssTime(parts[1].trim());
      const end = normalizeAssTime(parts[2].trim());
      const rawBody = parts.slice(9).join(',');
      const text = rawBody
        .replace(/\{[^}]*\}/g, '')
        .replace(/\\N/g, '\n')
        .replace(/\\n/g, '\n')
        .trim();
      if (start && end && text) {
        cues.push(`${start} --> ${end}\n${text}`);
      }
    }
    vttContent = `WEBVTT\n\n${cues.join('\n\n')}`;
  } else {
    // Standard SRT conversion
    const blocks = clean.split(/\n{2,}/);
    const convertedBlocks: string[] = [];
    for (const block of blocks) {
      const lines = block.split('\n').filter((l) => l.trim().length > 0);
      if (lines.length === 0) continue;
      let startIdx = 0;
      if (/^\d+$/.test(lines[0].trim()) && lines.length > 1 && lines[1].includes('-->')) {
        startIdx = 1;
      }
      if (!lines[startIdx] || !lines[startIdx].includes('-->')) continue;
      const timing = lines[startIdx].replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
      const body = lines.slice(startIdx + 1).join('\n');
      if (body.trim()) {
        convertedBlocks.push(`${timing}\n${body}`);
      }
    }
    vttContent = `WEBVTT\n\n${convertedBlocks.join('\n\n')}`;
  }

  try {
    const blob = new Blob([vttContent], { type: 'text/vtt;charset=utf-8' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function normalizeAssTime(raw: string): string {
  // h:mm:ss.cc -> hh:mm:ss.ccc
  const m = /^(\d+):(\d{2}):(\d{2})\.(\d{1,3})$/.exec(raw);
  if (!m) return '';
  const h = m[1].padStart(2, '0');
  const min = m[2];
  const sec = m[3];
  const ms = (m[4] + '000').slice(0, 3);
  return `${h}:${min}:${sec}.${ms}`;
}
