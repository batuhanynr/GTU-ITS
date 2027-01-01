/** Changes a field like a user would, so React and react-hook-form both see the new value. */
export function setNativeValue(field: HTMLSelectElement | HTMLInputElement, value: string) {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}
