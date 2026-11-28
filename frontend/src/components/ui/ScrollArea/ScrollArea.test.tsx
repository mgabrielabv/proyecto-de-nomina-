import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ScrollArea } from './ScrollArea';

describe('ScrollArea', () => {
  it('renderiza el tema onyx sin barras nativas', () => {
    const html = renderToStaticMarkup(
      <ScrollArea axis="both" className="table-scroll">
        <table>
          <tbody>
            <tr>
              <td>dato</td>
            </tr>
          </tbody>
        </table>
      </ScrollArea>,
    );
    expect(html).toContain('os-theme-onyx');
    expect(html).toContain('table-scroll');
    expect(html).toContain('dato');
    expect(html).not.toContain('scrollbar-width');
  });
});
