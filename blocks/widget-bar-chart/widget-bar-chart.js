/**
 * widget-bar-chart: horizontal grouped bar chart rendered from an authored table.
 *
 * Row 1 (header): category label | series 1 name | series 2 name | ...
 *   Optional trailing side columns: two or more header cells with the SAME
 *   label (e.g. "Durata media (min)") become a side value column, one value
 *   per series, shown next to each bar.
 * Rows 2+: category (e.g. year) | value per series | side value per series.
 * Numbers accept Italian decimal commas ("10,4"); the authored text is shown as label.
 * @param {Element} block
 */

function cellText(cell) {
  return cell ? cell.textContent.trim() : '';
}

function parseNumber(text) {
  const n = parseFloat(text.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function splitColumns(header) {
  const labels = header.slice(1);
  let sideStart = labels.length;
  const last = labels[labels.length - 1];
  if (labels.length >= 3 && last) {
    let i = labels.length - 1;
    while (i > 0 && labels[i - 1] === last) i -= 1;
    const sideCount = labels.length - i;
    if (sideCount >= 2 && sideCount === i) sideStart = i;
  }
  return {
    series: labels.slice(0, sideStart),
    sideLabel: sideStart < labels.length ? labels[sideStart] : null,
  };
}

export default function decorate(block) {
  const rows = [...block.children].map((row) => [...row.children]);
  if (rows.length < 2) return;

  const header = rows[0].map(cellText);
  const { series, sideLabel } = splitColumns(header);
  const data = rows.slice(1).map((cells) => ({
    category: cellText(cells[0]),
    values: series.map((_, i) => {
      const text = cellText(cells[i + 1]);
      return { text, value: parseNumber(text) };
    }),
    side: sideLabel ? series.map((_, i) => cellText(cells[series.length + i + 1])) : [],
  }));
  // logarithmic value axis rounded to powers of ten, as on the source charts
  const positives = data.flatMap((d) => d.values.map((v) => v.value)).filter((v) => v > 0);
  const lo = positives.length ? 10 ** Math.floor(Math.log10(Math.min(...positives))) : 1;
  let hi = positives.length ? 10 ** Math.ceil(Math.log10(Math.max(...positives))) : 10;
  if (hi <= lo) hi = lo * 10;
  const scale = (v) => {
    if (v <= lo) return 0;
    return Math.min(100, (Math.log10(v / lo) / Math.log10(hi / lo)) * 100);
  };

  const chart = document.createElement('div');
  chart.className = 'widget-bar-chart-chart';
  chart.setAttribute('role', 'figure');
  chart.setAttribute('aria-label', [header[0], ...series].filter(Boolean).join(', '));

  if (sideLabel) {
    const sideHead = document.createElement('div');
    sideHead.className = 'widget-bar-chart-side-head';
    const [, labelText, unitText] = sideLabel.match(/^(.*?)\s*(\([^)]*\))$/) || [];
    sideHead.textContent = unitText ? labelText : sideLabel;
    if (unitText) {
      const unitEl = document.createElement('span');
      unitEl.className = 'widget-bar-chart-side-unit';
      unitEl.textContent = unitText;
      sideHead.append(unitEl);
    }
    chart.append(sideHead);
  }

  data.forEach((d) => {
    const group = document.createElement('div');
    group.className = 'widget-bar-chart-group';

    const label = document.createElement('div');
    label.className = 'widget-bar-chart-category';
    label.textContent = d.category;
    group.append(label);

    const bars = document.createElement('div');
    bars.className = 'widget-bar-chart-bars';
    d.values.forEach((v, i) => {
      const line = document.createElement('div');
      line.className = `widget-bar-chart-line widget-bar-chart-series-${i + 1}`;
      line.style.setProperty('--widget-bar-chart-color', `var(--widget-bar-chart-series-${i + 1})`);

      const track = document.createElement('div');
      track.className = 'widget-bar-chart-track';
      const bar = document.createElement('div');
      bar.className = 'widget-bar-chart-bar';
      bar.style.width = `calc(${scale(v.value).toFixed(3)}% + 4px)`;
      bar.dataset.tooltip = `${series[i]}: ${v.text}`;
      const value = document.createElement('span');
      value.className = 'widget-bar-chart-value';
      value.textContent = v.text;
      bar.append(value);
      track.append(bar);
      line.append(track);

      if (sideLabel) {
        const side = document.createElement('div');
        side.className = 'widget-bar-chart-side';
        side.textContent = d.side[i];
        line.append(side);
      }
      bars.append(line);
    });
    group.append(bars);
    chart.append(group);
  });

  const legend = document.createElement('ul');
  legend.className = 'widget-bar-chart-legend';
  series.forEach((name, i) => {
    const li = document.createElement('li');
    li.className = `widget-bar-chart-series-${i + 1}`;
    li.style.setProperty('--widget-bar-chart-color', `var(--widget-bar-chart-series-${i + 1})`);
    const swatch = document.createElement('span');
    swatch.className = 'widget-bar-chart-swatch';
    const text = document.createElement('span');
    text.className = 'widget-bar-chart-legend-label';
    text.textContent = name;
    li.append(swatch, text);
    legend.append(li);
  });

  // keep the authored data as an accessible table for screen readers
  // wrapped in a clipping div: tables ignore width/overflow and would widen the page
  const dataWrap = document.createElement('div');
  dataWrap.className = 'widget-bar-chart-data';
  const table = document.createElement('table');
  rows.forEach((cells, r) => {
    const tr = document.createElement('tr');
    cells.forEach((cell) => {
      const c = document.createElement(r === 0 ? 'th' : 'td');
      c.textContent = cellText(cell);
      tr.append(c);
    });
    table.append(tr);
  });

  dataWrap.append(table);
  block.replaceChildren(chart, legend, dataWrap);
}
