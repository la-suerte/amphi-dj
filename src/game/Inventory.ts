import { INVENTORY, ITEMS, type InventoryItem } from '../constants';

/** Equipped slot is an index, or null when the hands are empty. */
export class Inventory {
  readonly slots: (string | null)[];
  equippedIndex: number | null = null;
  onChange: () => void = () => {};

  constructor() {
    this.slots = [];
    for (let i = 0; i < INVENTORY.slots; i++) this.slots.push(ITEMS[i]?.id ?? null);
  }

  itemAt(i: number): InventoryItem | null {
    const id = this.slots[i];
    if (!id) return null;
    for (const it of ITEMS) if (it.id === id) return it;
    return null;
  }

  get equippedId(): string | null {
    return this.equippedIndex === null ? null : this.slots[this.equippedIndex];
  }

  toggle(index: number): void {
    if (index < 0 || index >= this.slots.length || !this.slots[index]) return;
    this.equippedIndex = this.equippedIndex === index ? null : index;
    this.onChange();
  }

  unequip(): void {
    if (this.equippedIndex === null) return;
    this.equippedIndex = null;
    this.onChange();
  }
}
