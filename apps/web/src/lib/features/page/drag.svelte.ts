import type { DropZone } from './drop-zone';

class DragState {
  pageId = $state<string | null>(null);
  overId = $state<string | null>(null);
  zone = $state<DropZone>('inside');

  start(pageId: string) {
    this.pageId = pageId;
  }

  over(pageId: string, zone: DropZone) {
    this.overId = pageId;
    this.zone = zone;
  }

  end() {
    this.pageId = null;
    this.overId = null;
  }
}

export const drag = new DragState();
