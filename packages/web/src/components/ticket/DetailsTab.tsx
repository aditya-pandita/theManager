import type { ReactNode } from 'react';

// Renders the ticket description. Supports the small markdown subset tickets use:
// "## " headings, "- " bullets, "- [ ]" / "- [x]" checkboxes, and **bold**.

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}

export function DetailsTab({ description }: { description: string | null | undefined }) {
  if (!description?.trim()) {
    return <div style={{ color: '#94a3b8', fontSize: '13px' }}>No description yet.</div>;
  }

  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`l${blocks.length}`} style={{ margin: '0 0 4px', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>{list}</ul>);
    list = [];
  };

  description.split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    const box = line.match(/^- \[( |x)\] (.*)$/i);
    if (box) {
      list.push(
        <li key={i} style={{ listStyle: 'none', marginLeft: '-18px', display: 'flex', gap: '8px' }}>
          <input type="checkbox" checked={box[1].toLowerCase() === 'x'} readOnly style={{ marginTop: '3px' }} />
          <span>{inline(box[2])}</span>
        </li>
      );
    } else if (line.startsWith('- ')) {
      list.push(<li key={i} style={{ listStyle: 'disc' }}>{inline(line.slice(2))}</li>);
    } else {
      flush();
      if (line.startsWith('## ')) {
        blocks.push(
          <div key={i} style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: blocks.length ? '14px' : 0 }}>
            {line.slice(3)}
          </div>
        );
      } else if (line.trim()) {
        blocks.push(<p key={i} style={{ margin: 0 }}>{inline(line)}</p>);
      }
    }
  });
  flush();

  return <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#1e293b', fontSize: '13px', lineHeight: 1.6 }}>{blocks}</div>;
}
