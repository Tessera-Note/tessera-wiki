type Side = { left: number; rtl?: boolean };

const GAP = 8;

export function place(menu: HTMLElement, at: Side) {
  const set = ({ left, rtl }: Side) => {
    menu.style.left = `${rtl ? Math.max(GAP, left - menu.offsetWidth) : left}px`;
  };
  set(at);
  return { update: set };
}

export const runsLeft = (element: Element) => getComputedStyle(element).direction === 'rtl';
