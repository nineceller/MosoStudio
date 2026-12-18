export function createHistory(limit = 80) {
  const history: string[] = [],
    future: string[] = [];
  let committed = '';
  function reset() {
    history.length = future.length = 0;
    committed = '';
  }
  function record(s: string) {
    if (s !== committed) {
      if (committed) history.push(committed);
      if (history.length > limit) history.shift();
      future.length = 0;
      committed = s;
    }
  }
  function travel(redo: boolean, load: (s: string) => void) {
    const [a, b] = redo ? [future, history] : [history, future];
    if (!a.length) return;
    const next = a[a.length - 1];
    load(next);
    b.push(committed);
    a.pop();
    committed = next;
  }
  return {
    reset,
    record,
    travel,
    get current() {
      return committed;
    },
    get canUndo() {
      return !!history.length;
    },
    get canRedo() {
      return !!future.length;
    },
  };
}
