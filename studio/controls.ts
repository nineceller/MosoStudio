export function control(
  parent: HTMLElement,
  key: string,
  title: string,
  value: string | number | boolean,
  update: (v: string | number | boolean) => void,
  commit: () => void,
  max = 1,
  min = 0,
  step = 0.01,
) {
  const row = document.createElement('label'),
    input = document.createElement('input'),
    out = document.createElement('output');
  row.className = 'setting';
  input.dataset.field = key;
  input.type =
    typeof value === 'boolean' ? 'checkbox' : typeof value === 'string' ? 'color' : 'range';
  if (typeof value === 'number') {
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
  }
  if (typeof value === 'boolean') input.checked = value;
  else input.value = String(value);
  function display() {
    out.textContent = input.type === 'checkbox' ? '' : input.value;
  }
  display();
  input.oninput = () => {
    display();
    update(
      input.type === 'checkbox'
        ? input.checked
        : input.type === 'range'
          ? input.valueAsNumber
          : input.value,
    );
  };
  input.onchange = commit;
  row.append(title, input, out);
  parent.append(row);
  return input;
}
