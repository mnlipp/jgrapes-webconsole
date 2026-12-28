/**
 * Provides tablist element.
 * @module AashTablist
 */
import Alpine from 'alpinejs';
import {
  AashComponent, Attribute, Data, Renderer, expressionConverter, aashId
} from '../../AashUtil';

interface PanelData {
  panelId: string;
  removeCallback: string | null;
  labelTarget: string;
}

/** @internal Position of a drop relative to a tab. */
type DropPosition = 'before' | 'after';

/** @internal Reactive drop indicator. */
interface DropTarget {
  panelId: string;
  position: DropPosition;
}

/** @internal Reactive offset of a touch-dragged tab. */
interface DragOffset {
  x: number;
  y: number;
}

/**
 * @internal AlpineJS data definition for the tablist component.
 */
interface TablistData {
  panels: PanelData[];
  selected: string | null;
  isVertical: boolean;
  removeLabel: string;
  firstDraggable: number;
  dragPanelId: string | null;
  dropTarget: DropTarget | null;
  dragOffset: DragOffset | null;
  selectPanel: (panelId: string) => void;
  onKey: (event: KeyboardEvent) => void;
  teleportLabel(panelId: string, labelTarget: string): void;
  runRemoveCallback(callback: string): void;
  startDrag(event: DragEvent, panelId: string): void;
  overDrag(event: DragEvent, panelId: string): void;
  leaveDrag(event: DragEvent, panelId: string): void;
  dropDrag(event: DragEvent, panelId: string): void;
  endDrag(): void;
  startTouchDrag(event: TouchEvent, panelId: string): void;
  moveTouchDrag(event: TouchEvent): void;
  endTouchDrag(event: TouchEvent): void;
  cancelTouchDrag(event: TouchEvent): void;
  tabDragStyle(panelId: string): string;
}

/** @internal Minimum touch movement that starts a drag. */
const TOUCH_DRAG_THRESHOLD = 6;

/**
 * Generates a
 * [tab list element](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)
 * and its child tab elements with all required ARIA attributes.
 * All tab elements have an `aria-controls` attribute that references the
 * associated tab panel.
 *
 * Tabs are defined via `<template provides="tab">` children with a
 * `panel-id` attribute referencing the controlled panel.
 * The template content becomes the tab label.
 * An optional `remove-callback` attribute is evaluated as an Alpine
 * expression.
 *
 * Tabs can be reordered by dragging them with the mouse, or by
 * touching and dragging them on touch devices. While a tab has
 * focus, `Alt`+`ArrowLeft`/`Alt`+`ArrowRight`
 * (`Alt`+`ArrowUp`/`Alt`+`ArrowDown` for a vertical tablist) moves it
 * by one position. After a successful reorder, an optional
 * `on-reorder` attribute is evaluated as an Alpine expression with the
 * new panel order (an array of panel ids) as its argument.
 *
 * Whenever the selection changes (by clicking a tab, or by navigating
 * with the keyboard), an optional `on-select` attribute is evaluated
 * as an Alpine expression with the id of the newly selected panel as
 * its argument.
 *
 * The leading tabs can be protected from reordering: the
 * `first-draggable` attribute (or the `firstDraggable` property)
 * gives the index of the first tab that may be reordered. Tabs before
 * that index cannot be dragged, and no tab can be dropped before or
 * after them. The default is 0, which protects no tab. Protected tabs
 * carry `draggable="false"`, so they can be styled with a rule such
 * as `[role="tab"][draggable="false"]`.
 *
 * Note: the pointer cursor during a native HTML5 drag is controlled
 * by the browser, so setting `cursor` on the tab elements has no
 * effect while dragging. Add your own hover cursor (e.g. `grab`) if
 * you want one.
 *
 * The `data-drop-target` attribute marks the tab that is the current
 * drop location during a drag; its value (`before` or `after`)
 * indicates where the dragged tab will be inserted. The library does
 * not style this. Add your own rules to show the insertion point. A
 * pseudo-element works well here, because it becomes part of the
 * tab's box and is therefore a valid drop target (a margin would lie
 * outside the box and fail the drop).
 *
 * For a horizontal tablist:
 *
 * ```css
 * aash2-tablist [role="tab"][data-drop-target="before"]::before,
 * aash2-tablist [role="tab"][data-drop-target="after"]::after {
 *     content: "";
 *     display: inline-block;
 *     width: 5px;
 * }
 * ```
 *
 * For a vertical tablist, open the gap vertically instead:
 *
 * ```css
 * aash2-tablist [role="tablist"][aria-orientation="vertical"]
 *     [role="tab"][data-drop-target="before"]::before,
 * aash2-tablist [role="tablist"][aria-orientation="vertical"]
 *     [role="tab"][data-drop-target="after"]::after {
 *     content: "";
 *     display: block;
 *     height: 5px;
 * }
 * ```
 *
 * The DOM is generated as shown in the
 * [WAI-ARIA Authoring Practices 1.1](https://www.w3.org/TR/wai-aria-practices-1.1/examples/tabs/tabs-2/tabs.html)
 *
 * Example:
 * ```html
 * <aash-tablist id="sampleTabs">
 *   <template provides="tab" panel-id="tab-1">
 *     <span>Tab 1</span>
 *   </template>
 *   <template provides="tab" panel-id="tab-2">
 *     <span>Tab 2</span>
 *   </template>
 * </aash-tablist>
 * <div id="tab-1" role="tabpanel">This is panel One.</div>
 * <div id="tab-2" role="tabpanel" hidden>This is panel Two.</div>
 * ```
 * 
 * An additional template with `provides="remove-label"` can be used to
 * provide a label for the remove button.
 * 
 * @class AashTablist
 */
@AashComponent()
export class AashTablist extends HTMLElement {

  /** @internal Reactive state managed by AlpineJS */
  private readonly ajsData: TablistData;
  /** @internal Observer for template children changes */
  private contentObserver = new MutationObserver(() => {
      Alpine.nextTick(() => this.updateContent());
  });

  /** @internal Panel id of the tab a touch drag started on */
  private touchPanelId: string | null = null;
  /** @internal Start position of the current touch drag */
  private touchStartX = 0;
  private touchStartY = 0;
  /** @internal Whether the current touch drag has started */
  private touchDragging = false;
  /** @internal Callback invoked after a successful reorder */
  private onReorderCb: ((order: string[]) => void) | null = null;
  /** @internal Callback invoked when the selection changes */
  private onSelectCb: ((panelId: string) => void) | null = null;

  constructor() {
    super();
    const element = this;
    this.ajsData = Alpine.reactive({
      panels: [],
      selected: null as string | null,
      removeLabel: "<span>X</span>",
      firstDraggable: 0,
      dragPanelId: null as string | null,
      dropTarget: null as DropTarget | null,
      dragOffset: null as DragOffset | null,

      get isVertical() {
        return element.isVertical;
      },

      selectPanel(panelId: string) {
        element.selectPanel(panelId);
      },

      onKey(event: KeyboardEvent) {
        element.onKey(event);
      },
      
      teleportLabel(panelId: string, labelTarget: string) {
        const tabTemplate = element
          .querySelector(`:scope > template[panel-id='${panelId}']`);
        // Ignored if added during current evaluation
        Alpine.nextTick(
            () => tabTemplate?.setAttribute("x-teleport", "#" + labelTarget));
      },
      
      runRemoveCallback(callback: string) {
        if (callback) {
            Alpine.evaluate(element, callback);
        }          
      },

      startDrag(event: DragEvent, panelId: string) {
        element.startDrag(event, panelId);
      },

      overDrag(event: DragEvent, panelId: string) {
        element.overDrag(event, panelId);
      },

      leaveDrag(event: DragEvent, panelId: string) {
        element.leaveDrag(event, panelId);
      },

      dropDrag(event: DragEvent, panelId: string) {
        element.dropDrag(event, panelId);
      },

      endDrag() {
        element.endDrag();
      },

      startTouchDrag(event: TouchEvent, panelId: string) {
        element.startTouchDrag(event, panelId);
      },

      moveTouchDrag(event: TouchEvent) {
        element.moveTouchDrag(event);
      },

      endTouchDrag(event: TouchEvent) {
        element.endTouchDrag(event);
      },

      cancelTouchDrag(event: TouchEvent) {
        element.cancelTouchDrag(event);
      },

      tabDragStyle(panelId: string) {
        return element.tabDragStyle(panelId);
      }
    } satisfies TablistData);
  }

  @Data()
  protected data(): object {
    return this.ajsData;
  }
  
  /** @internal Renders tab strip as HTML with Alpine directives. */
  @Renderer()
  protected render() {
    const shown = this.ownerDocument.createRange().createContextualFragment(
      `<div class="aash-tablist" role="tablist"
          :aria-orientation="isVertical ? 'vertical' : 'horizontal'"
          @keydown="onKey" @keyup="onKey" x-cloak>
        <template x-for="(panel, index) of panels" :key="panel.panelId">
          <span :id="panel.panelId + '-tab'" role="tab"
            :draggable="index >= firstDraggable ? 'true' : 'false'"
            :aria-selected="selected == panel.panelId ? 'true' : 'false'"
            :aria-controls="panel.panelId"
            :data-dragging="dragPanelId == panel.panelId ? '' : null"
            :data-drop-target="dropTarget
                && dropTarget.panelId == panel.panelId
                ? dropTarget.position : null"
            :style="tabDragStyle(panel.panelId)"
            @dragstart="startDrag($event, panel.panelId)"
            @dragover="overDrag($event, panel.panelId)"
            @dragleave="leaveDrag($event, panel.panelId)"
            @drop="dropDrag($event, panel.panelId)"
            @dragend="endDrag()"
            @touchstart="startTouchDrag($event, panel.panelId)"><button
              type="button" :id="panel.labelTarget"
              :tabindex="selected == panel.panelId ? 0 : -1"
              @click="selectPanel(panel.panelId)"
              x-init="teleportLabel(panel.panelId, panel.labelTarget)">
            </button><button type="button" tabindex="-1"
              class="aash-tablist-remove" x-show="!!panel.removeCallback"
              @click="runRemoveCallback(panel.removeCallback)"
              x-html="removeLabel">
            </button></span>
        </template>
      </div>`);
    this.prepend(shown);
    this.updateContent();
  }

  /** @internal Update panel "registry". */
  private updateContent() {
    this.contentObserver.disconnect();

    // Update remove label
    const removeLabelTemplate 
      = this.querySelector(':scope > template[provides="remove-label"]');
    if (removeLabelTemplate) {
      this.ajsData.removeLabel = removeLabelTemplate.innerHTML;
    }
        
    // Update reactive panel infos
    this.ajsData.panels = [];
    const tabTemplates 
      = this.querySelectorAll(':scope > template[provides="tab"]');
    tabTemplates.forEach((tabTemplate, index) => {
      const panelId = tabTemplate.getAttribute('panel-id');
      if (panelId === null) {
          return;
      }
      const labelTarget = tabTemplate.getAttribute('x-teleport')
        || aashId();
      const removeCallback = tabTemplate.getAttribute('remove-callback');
      this.ajsData.panels.push({ panelId, removeCallback,
        labelTarget });

      // Maybe select first panel. This must not invoke the
      // on-select callback: the expression converter may not be
      // ready yet, and the initial selection is not a user choice.
      if (index === 0 && this.ajsData.selected === null) {
        this.ajsData.selected = panelId;
      }

      // Setup tabpanel
      this.setupTabpanel(panelId);
    });

    this.contentObserver.observe(this, {
      childList: true,
      subtree: false,
      attributes: false,
      characterData: false,
    });
  }

  disconnectedCallback() {
    this.contentObserver.disconnect();
    document.removeEventListener('touchmove', this.ajsData.moveTouchDrag);
    document.removeEventListener('touchend', this.ajsData.endTouchDrag);
    document.removeEventListener('touchcancel',
        this.ajsData.cancelTouchDrag);
  }
  
  /** @internal Sets up a tabpanel element with required attributes. */
  private setupTabpanel(panelId: string): void {
    const tabpanel = document.querySelector(`[id='${panelId}']`);
    if (!tabpanel) {
      return;
    }
    tabpanel.setAttribute("role", "tabpanel");
    tabpanel.setAttribute("aria-labelledby", panelId + '-tab');
    if (tabpanel.getAttribute('id') === this.ajsData.selected) {
      tabpanel.removeAttribute("hidden");
    } else {
      tabpanel.setAttribute("hidden", "");
    }
  }

  get isVertical() {
    return this.getAttribute("aria-orientation") === "vertical";
  }
  
  /**
   * Selects (activates) the panel with the given id. If the
   * selection changes, the `on-select` callback is invoked with
   * the new panel id.
   * @param panelId the id of the panel to select
   */
  selectPanel(panelId: string): void {
    if (this.ajsData.selected === panelId) {
      return;
    }
    if (this.ajsData.selected) {
      const tabpanel 
        = document.querySelector("[id='" + this.ajsData.selected + "']");
      if (tabpanel) {
        tabpanel.setAttribute("hidden", "");
      }
    }
    this.ajsData.selected = panelId;
    const tabpanel 
      = document.querySelector("[id='" + this.ajsData.selected + "']");
    if (tabpanel) {
      tabpanel.removeAttribute("hidden");
    }
    if (this.onSelectCb) {
      this.onSelectCb(panelId);
    }
  }

  /**
   * Removes the panel with the given id.
   * @param panelId the id of the panel to remove
   */
  removePanel(panelId: string): void {
    const tabpanel = document.querySelector(`[id='${panelId}']`);
    if (tabpanel) {
      tabpanel.setAttribute("hidden", "");
    }
    
    const panels = this.ajsData.panels;
    let prevPanel = 0;
    for (let i = 0; i < panels.length; i++) {
      if (panels[i].panelId === panelId) {
        panels.splice(i, 1);
        break;
      }
      prevPanel = i;
    }
    
    const template 
        = this.querySelector(`:scope > template[panel-id="${panelId}"]`);
    if (template) {
      template.remove();
    }
    
    if (panels.length > 0) {
      this.selectPanel(panels[prevPanel].panelId);
    }
  }

  /** @internal Starts a mouse drag on a tab. */
  private startDrag(event: DragEvent, panelId: string): void {
    if (!this.canReorder(panelId)) {
      return;
    }
    this.ajsData.dragPanelId = panelId;
    if (event.dataTransfer) {
      event.dataTransfer.setData('text/plain', panelId);
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  /** @internal Updates the drop indicator during a mouse drag. */
  private overDrag(event: DragEvent, panelId: string): void {
    if (!this.ajsData.dragPanelId || panelId === this.ajsData.dragPanelId
        || !this.canReorder(panelId)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.setDropTarget(panelId,
        this.dropPositionAt(event.clientX, event.clientY, panelId));
  }

  /** @internal Clears the drop indicator when leaving a tab. */
  private leaveDrag(event: DragEvent, panelId: string): void {
    const related = event.relatedTarget as Node | null;
    const current = event.currentTarget as Node | null;
    if (related && current?.contains(related)) {
      // Moving between child elements, not leaving the tab
      return;
    }
    if (this.ajsData.dropTarget?.panelId === panelId) {
      this.ajsData.dropTarget = null;
    }
  }

  /** @internal Moves the dragged tab to the drop position. */
  private dropDrag(event: DragEvent, panelId: string): void {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = this.ajsData.dragPanelId;
    if (sourceId && sourceId !== panelId && this.canReorder(panelId)) {
      this.movePanel(sourceId, panelId,
          this.dropPositionAt(event.clientX, event.clientY, panelId));
    }
    this.endDrag();
  }

  /** @internal Clears all drag state. */
  private endDrag(): void {
    this.ajsData.dragPanelId = null;
    this.ajsData.dropTarget = null;
    this.ajsData.dragOffset = null;
  }

  /** @internal Starts tracking a touch drag on a tab. */
  private startTouchDrag(event: TouchEvent, panelId: string): void {
    if (!this.canReorder(panelId)) {
      return;
    }
    const touch = event.touches[0];
    if (!touch) {
      return;
    }
    this.touchPanelId = panelId;
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.touchDragging = false;
    document.addEventListener('touchmove', this.ajsData.moveTouchDrag,
        { passive: false });
    document.addEventListener('touchend', this.ajsData.endTouchDrag);
    document.addEventListener('touchcancel',
        this.ajsData.cancelTouchDrag);
  }

  /** @internal Moves the dragged tab during a touch drag. */
  private moveTouchDrag(event: TouchEvent): void {
    const touch = event.touches[0];
    if (!touch || !this.touchPanelId) {
      return;
    }
    const dx = touch.clientX - this.touchStartX;
    const dy = touch.clientY - this.touchStartY;
    if (!this.touchDragging) {
      // Only start a drag if the movement is clearly along the
      // tablist axis, so scrolling on the other axis still works.
      const primary = this.isVertical ? Math.abs(dy) : Math.abs(dx);
      const secondary = this.isVertical ? Math.abs(dx) : Math.abs(dy);
      if (primary < TOUCH_DRAG_THRESHOLD || secondary > primary) {
        return;
      }
      this.touchDragging = true;
      this.ajsData.dragPanelId = this.touchPanelId;
    }
    event.preventDefault();
    this.ajsData.dragOffset = { x: dx, y: dy };
    const target = this.touchDropTarget(touch.clientX, touch.clientY);
    if (target) {
      this.setDropTarget(target.panelId, target.position);
    }
  }

  /** @internal Finishes a touch drag and performs the move. */
  private endTouchDrag(_event: TouchEvent): void {
    const wasDragging = this.touchDragging;
    const sourceId = this.touchPanelId;
    const target = this.ajsData.dropTarget;
    this.resetTouchDrag();
    if (wasDragging && sourceId && target
        && target.panelId !== sourceId) {
      this.movePanel(sourceId, target.panelId, target.position);
    }
  }

  /** @internal Aborts a touch drag. */
  private cancelTouchDrag(_event: TouchEvent): void {
    this.resetTouchDrag();
  }

  /** @internal Removes touch drag listeners and state. */
  private resetTouchDrag(): void {
    this.touchPanelId = null;
    this.touchDragging = false;
    document.removeEventListener('touchmove', this.ajsData.moveTouchDrag);
    document.removeEventListener('touchend', this.ajsData.endTouchDrag);
    document.removeEventListener('touchcancel',
        this.ajsData.cancelTouchDrag);
    this.ajsData.dragPanelId = null;
    this.ajsData.dropTarget = null;
    this.ajsData.dragOffset = null;
  }

  /** @internal Style for the tab moved by a touch drag. */
  private tabDragStyle(panelId: string): string {
    const offset = this.ajsData.dragOffset;
    if (this.ajsData.dragPanelId === panelId && offset) {
      return 'position: relative; z-index: 1; left: ' + offset.x
        + 'px; top: ' + offset.y + 'px;';
    }
    return '';
  }

  /** @internal Sets the drop target if it changed. */
  private setDropTarget(panelId: string, position: DropPosition): void {
    const current = this.ajsData.dropTarget;
    if (!current || current.panelId !== panelId
        || current.position !== position) {
      this.ajsData.dropTarget = { panelId, position };
    }
  }

  /** @internal Drop position relative to the tab at the pointer. */
  private dropPositionAt(x: number, y: number,
      panelId: string): DropPosition {
    const tab = document.getElementById(panelId + '-tab');
    if (!tab) {
      return 'after';
    }
    const rect = tab.getBoundingClientRect();
    const midpoint = this.isVertical
      ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
    return (this.isVertical ? y : x) < midpoint ? 'before' : 'after';
  }

  /**
   * @internal Drop target for a touch point: the tab containing the
   * point (if any), otherwise the tab nearest to it on the primary
   * axis.
   */
  private touchDropTarget(x: number, y: number): DropTarget | null {
    let nearest: DropTarget | null = null;
    let nearestDistance = Number.MAX_VALUE;
    for (const panel of this.ajsData.panels) {
      if (panel.panelId === this.touchPanelId
          || !this.canReorder(panel.panelId)) {
        continue;
      }
      const tab = document.getElementById(panel.panelId + '-tab');
      if (!tab) {
        continue;
      }
      const rect = tab.getBoundingClientRect();
      const vertical = this.isVertical;
      const contains = vertical
        ? y >= rect.top && y <= rect.bottom
        : x >= rect.left && x <= rect.right;
      const pointer = vertical ? y : x;
      const mid = vertical
        ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
      if (contains) {
        return { panelId: panel.panelId,
          position: pointer < mid ? 'before' : 'after' };
      }
      const distance = Math.abs(pointer - mid);
      if (distance < nearestDistance) {
        nearest = { panelId: panel.panelId,
          position: pointer < mid ? 'before' : 'after' };
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  /**
   * @internal Index of the panel with the given id in the panel
   * list, or -1 if the panel does not exist.
   */
  private panelIndex(panelId: string): number {
    const panels = this.ajsData.panels;
    for (let i = 0; i < panels.length; i++) {
      if (panels[i].panelId === panelId) {
        return i;
      }
    }
    return -1;
  }

  /**
   * @internal Whether the panel at the given index may be reordered.
   * Panels before the first draggable index are protected.
   */
  private canReorderIndex(index: number): boolean {
    return index >= this.ajsData.firstDraggable;
  }

  /**
   * @internal Whether the panel with the given id may be reordered.
   */
  private canReorder(panelId: string): boolean {
    return this.canReorderIndex(this.panelIndex(panelId));
  }

  /**
   * Moves the panel with the given id before or after the panel with
   * the target id, and fires the on-reorder callback.
   */
  private movePanel(sourceId: string, targetId: string,
      position: DropPosition): void {
    let source: HTMLTemplateElement | null = null;
    let target: HTMLTemplateElement | null = null;
    for (const template of Array.from(
        this.querySelectorAll<HTMLTemplateElement>(
            ':scope > template[provides="tab"]'))) {
      const panelId = template.getAttribute('panel-id');
      if (panelId === sourceId) {
        source = template;
      } else if (panelId === targetId) {
        target = template;
      }
    }
    if (!source || !target || !this.canReorder(sourceId)
        || !this.canReorder(targetId)) {
      return;
    }
    this.insertBefore(source,
        position === 'before' ? target : target.nextSibling);
    if (this.onReorderCb) {
      const order: string[] = [];
      for (const template of this.querySelectorAll<HTMLTemplateElement>(
          ':scope > template[provides="tab"]')) {
        order.push(template.getAttribute('panel-id') ?? '');
      }
      this.onReorderCb(order);
    }
  }

  /** @internal Position delta of a keyboard-initiated panel move. */
  private reorderDelta(key: string, isVertical: boolean): number {
    if (isVertical) {
      if (key === "ArrowUp") {
        return -1;
      }
      if (key === "ArrowDown") {
        return 1;
      }
    } else {
      if (key === "ArrowLeft") {
        return -1;
      }
      if (key === "ArrowRight") {
        return 1;
      }
    }
    return 0;
  }

  /** @internal Moves the selected panel by the given delta. */
  private moveSelectedPanel(delta: number): void {
    const panels = this.ajsData.panels;
    let panelIndex = -1;
    for (let i = 0; i < panels.length; i++) {
      if (panels[i].panelId === this.ajsData.selected) {
        panelIndex = i;
        break;
      }
    }
    const targetIndex = panelIndex + delta;
    if (panelIndex < 0 || targetIndex < 0
        || targetIndex >= panels.length
        || !this.canReorderIndex(panelIndex)
        || !this.canReorderIndex(targetIndex)) {
      return;
    }
    const movedId = panels[panelIndex].panelId;
    this.movePanel(movedId, panels[targetIndex].panelId,
        delta < 0 ? "before" : "after");
    // The DOM rebuild is asynchronous; refocus the moved tab once it
    // has settled.
    requestAnimationFrame(() => {
      const tab = document.querySelector(
          "[id='" + movedId + "-tab'] > button");
      (tab as HTMLElement)?.focus();
    });
  }

  /**
   * Callback invoked when the tab order changes (by dragging or by
   * keyboard). The expression receives the new panel order (an array
   * of panel ids) as its argument.
   */
  @Attribute('on-reorder', expressionConverter)
  set onReorder(value: ((order: string[]) => void) | null) {
    this.onReorderCb = value;
  }

  /**
   * Callback invoked when the selected panel changes (by clicking a
   * tab or by keyboard navigation). The expression receives the id
   * of the newly selected panel as its argument.
   */
  @Attribute('on-select', expressionConverter)
  set onSelect(value: ((panelId: string) => void) | null) {
    this.onSelectCb = value;
  }

  /**
   * The index of the first tab that may be reordered by dragging or
   * with the keyboard. Tabs before that index are protected: they
   * cannot be dragged, and no tab can be dropped before or after
   * them. The default is 0, which protects no tab. Can be set as an
   * attribute (`first-draggable`) or via the property.
   */
  @Attribute('first-draggable')
  set firstDraggable(value: number | null) {
    const index = Number(value);
    this.ajsData.firstDraggable = isFinite(index) && index > 0
        ? Math.floor(index) : 0;
  }

  get firstDraggable(): number {
    return this.ajsData.firstDraggable;
  }

  private onKey(event: KeyboardEvent) {
    const isVertical = this.isVertical;
    if (event.type === "keydown") {
      if (isVertical && ["ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
      }
      return;
    }
    if (event.type !== "keyup") {
      return;
    }

    const panels = this.ajsData.panels;
    let panelIndex = -1;
    for (let i = 0; i < panels.length; i++) {
      if (panels[i].panelId === this.ajsData.selected) {
        panelIndex = i;
        break;
      }
    }
    if (panelIndex < 0) {
      return;
    }

    if (event.altKey && !event.ctrlKey && !event.metaKey) {
      const delta = this.reorderDelta(event.key, isVertical);
      if (delta !== 0) {
        event.preventDefault();
        this.moveSelectedPanel(delta);
        return;
      }
    }

    let handled = false;

    if ((isVertical && event.key === "ArrowUp")
      || (!isVertical && event.key === "ArrowLeft")) {
      this.selectPanel(panels[(panelIndex - 1 
          + panels.length) % panels.length].panelId);
      handled = true;
    } else if ((isVertical && event.key === "ArrowDown")
        || (!isVertical && event.key === "ArrowRight")) {
      this.selectPanel(panels[(panelIndex + 1) % panels.length].panelId);
      handled = true;
    } else if (event.key === "Delete") {
      const callback = panels[panelIndex].removeCallback;
      if (callback) {
        Alpine.evaluate(this, callback);
        handled = true;
      }
    } else if (event.key === "Home") {
      this.selectPanel(panels[0].panelId);
      handled = true;
    } else if (event.key === "End") {
      this.selectPanel(panels[panels.length - 1].panelId);
      handled = true;
    }

    if (handled) {
      event.preventDefault();
      const tab = document.querySelector(
          "[id='" + this.ajsData.selected + "-tab'] > button");
      (tab as HTMLElement)?.focus();
    }
  }
}

/**
 * Injects the global styles for the tablist once.
 */
const injectStyles = () => {
  if (!document.querySelector('style[aash-tablist-styles]')) {
    const style = document.createElement('style');
    style.setAttribute('aash-tablist-styles', '');
    style.textContent = `
aash2-tablist [role="tab"] {
    touch-action: pan-y;
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
}

aash2-tablist [role="tablist"][aria-orientation="vertical"]
    [role="tab"] {
    touch-action: pan-x;
}

aash2-tablist [role="tab"][data-dragging] {
    opacity: 0.5;
}`;
    document.head.appendChild(style);
  }
};

injectStyles();

customElements.define('aash2-tablist', AashTablist);