/**
 * Єдиний стек «шарів» (екрани, шторки, переглядач фото, трейлер) поверх історії браузера.
 *
 * Кожен відкритий шар = один запис history.pushState. Системна кнопка «Назад» (Android)
 * закриває верхній шар. Якщо шар закрито кнопкою в інтерфейсі — робимо history.back()
 * і відкладаємо нові pushState, доки цей back не відпрацює (інакше він «зʼїв» би новий шар).
 */

interface Layer {
  id: number;
  onBack: () => void;
  pushed: boolean;
}

const layers: Layer[] = [];
let seq = 0;
let pendingBacks = 0;
let installed = false;

function flushPushes() {
  for (const layer of layers) {
    if (!layer.pushed) {
      window.history.pushState({ layer: layer.id }, '');
      layer.pushed = true;
    }
  }
}

function onPopState() {
  if (pendingBacks > 0) {
    // Це наш програмний back після закриття шару через UI
    pendingBacks -= 1;
    if (pendingBacks === 0) flushPushes();
    return;
  }
  // Користувач натиснув «Назад» — закриваємо верхній шар
  const top = layers.pop();
  top?.onBack();
}

function install() {
  if (installed || typeof window === 'undefined') return;
  window.addEventListener('popstate', onPopState);
  installed = true;
}

export function openLayer(onBack: () => void): number {
  install();
  const layer: Layer = { id: ++seq, onBack, pushed: false };
  layers.push(layer);
  if (pendingBacks === 0) flushPushes();
  return layer.id;
}

/** Закриття шару з інтерфейсу (не кнопкою «Назад») */
export function closeLayer(id: number) {
  const index = layers.findIndex((l) => l.id === id);
  if (index === -1) return; // уже закрито через «Назад»
  const [layer] = layers.splice(index, 1);
  if (!layer.pushed) return; // ще не встигли додати в історію — нічого відкочувати
  pendingBacks += 1;
  window.history.back();
}
