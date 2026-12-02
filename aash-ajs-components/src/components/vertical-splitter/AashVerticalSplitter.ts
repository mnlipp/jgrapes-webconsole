/**
 * Provides a vertical splitter with resizable left and right panels.
 *
 * @module AashVerticalSplitter
 */
import Alpine from 'alpinejs';
import {
  AashComponent,
  Attribute,
  booleanConverter,
  Data,
  expressionConverter,
  Renderer,
  aashId
} from '../../AashUtil';

/** @internal Reactive data shape exposed to Alpine. */
interface SplitterData {
  /** Current fraction of total width allocated to the left panel. */
  splitFraction: number;
  /** Whether the splitter bar is currently being dragged. */
  isDragging: boolean;
  /** Whether resizing is disabled. */
  disabled: boolean;

  /** Start a drag operation. */
  startDrag: (event: MouseEvent) => void;
  /** Move the splitter during a drag. */
  moveDrag: (event: MouseEvent) => void;
  /** End a drag operation. */
  endDrag: (event: MouseEvent) => void;
  /** Keyboard adjustment (arrow keys). */
  handleKey: (event: KeyboardEvent) => void;
  /** Start a touch drag operation. */
  startTouchDrag: (event: TouchEvent) => void;
  /** Move the splitter during a touch drag. */
  moveTouchDrag: (event: TouchEvent) => void;
  /** End a touch drag operation. */
  endTouchDrag: (event: TouchEvent) => void;
  /** Set x-teleport on a template in the next Alpine tick. */
  teleportPanel: (template: HTMLTemplateElement, targetId: string) => void;
}

/**
 * @classdesc
 * A resizable vertical splitter with two panels.
 *
 * The left and right panels are defined by child templates with
 * `provides="panel"`. The first template becomes the left panel,
 * the second the right panel.
 *
 * Example:
 * ```html
 * <aash2-vertical-splitter split-fraction="0.4"
 *     on-resize-end="console.log($event.detail)">
 *   <template provides="panel">
 *     <div>Left content</div>
 *   </template>
 *   <template provides="panel">
 *     <div>Right content</div>
 *   </template>
 * </aash2-vertical-splitter>
 * ```
 *
 * The following properties can be set as HTML attributes:
 * - `split-fraction` — initial fraction (0-1) for the left panel width
 * - `min-left` — minimum width in pixels for the left panel
 * - `min-right` — minimum width in pixels for the right panel
 * - `min-fraction-left` — minimum fraction (0-1) for the left panel,
 *                         combined with `min-left` (whichever is larger)
 * - `min-fraction-right` — minimum fraction (0-1) for the right panel,
 *                          combined with `min-right` (whichever is larger)
 * - `on-resize-end` — Alpine expression called when drag ends
 * - `disabled` — boolean flag to prevent resizing
 *
 * @class AashVerticalSplitter
 */
@AashComponent()
export class AashVerticalSplitter extends HTMLElement {

  /** @internal Reactive state managed by AlpineJS */
  private readonly ajsData: SplitterData;

  /** @internal Observer for template children changes */
  private contentObserver = new MutationObserver(() => {
    Alpine.nextTick(() => this.updateContent());
  });

  private minLeft: number = 50;
  private minRight: number = 50;
  /** @internal Fraction-based minimums (null = not set) */
  private minFractionLeft: number | null = null;
  private minFractionRight: number | null = null;
  private onResizeEndCb: ((fraction: number) => void) | null = null;
  private disabledFlag: boolean = false;

  /** @internal Alpine teleport target for the left panel */
  private readonly leftPanelId = aashId() + '-left';
  /** @internal Alpine teleport target for the right panel */
  private readonly rightPanelId = aashId() + '-right';

  /** @internal Drag state (not reactive — managed internally) */
  private dragContainerWidth = 0;
  private dragStartFraction = 0;

  constructor() {
    super();
    const element = this;
    this.ajsData = Alpine.reactive({
      splitFraction: 0.5,
      isDragging: false,

      get disabled() {
        return element.disabledFlag;
      },

      startDrag(event: MouseEvent) {
        element.startDrag(event);
      },

      moveDrag(event: MouseEvent) {
        element.moveDrag(event);
      },

      endDrag(event: MouseEvent) {
        element.endDrag(event);
      },

      handleKey(event: KeyboardEvent) {
        element.handleKey(event);
      },

      startTouchDrag(event: TouchEvent) {
        element.startTouchDrag(event);
      },

      moveTouchDrag(event: TouchEvent) {
        element.moveTouchDrag(event);
      },

      endTouchDrag(event: TouchEvent) {
        element.endTouchDrag(event);
      },

      teleportPanel(template: HTMLTemplateElement, targetId: string) {
        Alpine.nextTick(
          () => template?.setAttribute('x-teleport', '#' + targetId));
      }
    } satisfies SplitterData);
  }

  @Data()
  protected data(): object {
    return this.ajsData;
  }

  /** @internal Renders the splitter layout with Alpine directives. */
  @Renderer()
  protected render() {
    const fragment = this.ownerDocument.createRange()
      .createContextualFragment(
        `<div class="aash-vertical-splitter">
          <div id="${this.leftPanelId}" class="aash-splitter-panel aash-splitter-left"
               :style="'width:' + (splitFraction * 100) + '%'">
          </div>
          <div class="aash-splitter-bar"
               role="separator"
               tabindex="0"
               aria-orientation="vertical"
               :aria-valuenow="(splitFraction * 100).toFixed(1)"
               aria-valuemin="0"
               aria-valuemax="100"
               @mousedown="startDrag"
               @touchstart="startTouchDrag"
               @touchmove.prevent="moveTouchDrag"
               @touchend="endTouchDrag"
               @keydown="handleKey"
               x-bind:data-dragging="isDragging ? 'true' : 'false'"
               x-bind:class="disabled ? 'aash-splitter-bar--disabled' : ''">
          </div>
          <div id="${this.rightPanelId}" class="aash-splitter-panel aash-splitter-right"
               :style="'width:' + ((1 - splitFraction) * 100) + '%'">
          </div>
        </div>`);
    this.appendChild(fragment);
    this.updateContent();
  }


  /** @internal Wires templates to panel targets via x-teleport. */
  private updateContent() {
    this.contentObserver.disconnect();

    const templates = this.querySelectorAll<HTMLTemplateElement>(
      ':scope > template[provides="panel"]');

    // Assign each template an x-teleport target via Alpine.nextTick
    // so Alpine picks it up in its next evaluation cycle.
    if (templates[0]) {
      Alpine.nextTick(() => {
        templates[0]?.setAttribute('x-teleport', '#' + this.leftPanelId);
      });
    }
    if (templates[1]) {
      Alpine.nextTick(() => {
        templates[1]?.setAttribute('x-teleport', '#' + this.rightPanelId);
      });
    }

    this.contentObserver.observe(this, {
      childList: true,
      subtree: false
    });
  }

  /** @internal Begins drag on the splitter bar. */
  private startDrag(event: MouseEvent) {
    if (this.disabledFlag) return;
    event.preventDefault();

    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    if (!container) return;

    this.dragContainerWidth = container.offsetWidth;
    this.dragStartFraction = this.ajsData.splitFraction;
    this.ajsData.isDragging = true;

    document.addEventListener('mousemove', this.ajsData.moveDrag, {
      passive: true
    });
    document.addEventListener('mouseup', this.ajsData.endDrag);
  }

  /** @internal Adjusts splitter position during a drag. */
  private moveDrag(event: MouseEvent) {
    if (!this.ajsData.isDragging) return;

    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    if (!container) return;

    const currentWidth = container.offsetWidth;
    const rect = container.getBoundingClientRect();
    const dx = event.clientX - rect.left
      - this.dragStartFraction * this.dragContainerWidth;

    let newFraction = this.dragStartFraction + dx / currentWidth;
    this.ajsData.splitFraction = this.clampFraction(newFraction);
  }

  /** @internal Releases drag state and fires callback. */
  private endDrag(_event: MouseEvent) {
    if (!this.ajsData.isDragging) return;

    this.ajsData.isDragging = false;
    document.removeEventListener('mousemove', this.ajsData.moveDrag);
    document.removeEventListener('mouseup', this.ajsData.endDrag);

    if (this.onResizeEndCb) {
      this.onResizeEndCb(this.ajsData.splitFraction);
    }
  }

  /** @internal Begins touch drag on the splitter bar. */
  private startTouchDrag(event: TouchEvent) {
    if (this.disabledFlag) return;
    event.preventDefault();

    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    if (!container) return;

    this.dragContainerWidth = container.offsetWidth;
    this.dragStartFraction = this.ajsData.splitFraction;
    this.ajsData.isDragging = true;

    // Track touch via document to catch movement outside the bar
    document.addEventListener('touchmove', this.ajsData.moveTouchDrag, {
      passive: false
    });
    document.addEventListener('touchend', this.ajsData.endTouchDrag);
  }

  /** @internal Adjusts splitter position during a touch drag. */
  private moveTouchDrag(event: TouchEvent) {
    if (!this.ajsData.isDragging) return;

    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    if (!container) return;

    const touch = event.touches[0];
    if (!touch) return;

    const currentWidth = container.offsetWidth;
    const rect = container.getBoundingClientRect();
    const dx = touch.clientX - rect.left
      - this.dragStartFraction * this.dragContainerWidth;

    let newFraction = this.dragStartFraction + dx / currentWidth;
    this.ajsData.splitFraction = this.clampFraction(newFraction);
  }

  /** @internal Releases touch drag state and fires callback. */
  private endTouchDrag(_event: TouchEvent) {
    if (!this.ajsData.isDragging) return;

    this.ajsData.isDragging = false;
    document.removeEventListener('touchmove', this.ajsData.moveTouchDrag);
    document.removeEventListener('touchend', this.ajsData.endTouchDrag);

    if (this.onResizeEndCb) {
      this.onResizeEndCb(this.ajsData.splitFraction);
    }
  }

  /** @internal Handles arrow-key adjustments when bar is focused. */
  private handleKey(event: KeyboardEvent) {
    if (this.disabledFlag) return;

    const step = 0.02; // 2% per key press
    let delta = 0;

    if (event.key === 'ArrowLeft') {
      delta = -step;
    } else if (event.key === 'ArrowRight') {
      delta = step;
    } else {
      return;
    }

    event.preventDefault();
    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    if (!container) return;

    const currentWidth = container.offsetWidth;
    let newFraction = this.ajsData.splitFraction + delta;

    this.ajsData.splitFraction = this.clampFraction(newFraction);
  }

  /**
   * @internal Computes min/max fraction bounds from fraction or pixel
   * constraints, whichever is active. The effective minimum is the
   * larger of the fraction-based and pixel-based values.
   */
  private clampFraction(fraction: number): number {
    const container = this.querySelector<HTMLDivElement>(
      '.aash-vertical-splitter');
    const width = container?.offsetWidth ?? this.dragContainerWidth;

    // Effective left minimum: larger of fraction or pixel-based
    let effectiveMinLeft = 0;
    if (this.minFractionLeft !== null) {
      effectiveMinLeft = Math.max(effectiveMinLeft, this.minFractionLeft);
    }
    if (this.minLeft > 0) {
      effectiveMinLeft = Math.max(effectiveMinLeft, this.minLeft / width);
    }

    // Effective right minimum: larger of fraction or pixel-based
    let effectiveMinRight = 0;
    if (this.minFractionRight !== null) {
      effectiveMinRight = Math.max(effectiveMinRight, this.minFractionRight);
    }
    if (this.minRight > 0) {
      effectiveMinRight = Math.max(effectiveMinRight, this.minRight / width);
    }

    const maxFraction = 1 - effectiveMinRight;
    return Math.round(
      Math.max(effectiveMinLeft, Math.min(maxFraction, fraction)) * 1000
    ) / 1000;
  }

  disconnectedCallback() {
    this.contentObserver.disconnect();
    document.removeEventListener('mousemove', this.ajsData.moveDrag);
    document.removeEventListener('mouseup', this.ajsData.endDrag);
    document.removeEventListener('touchmove', this.ajsData.moveTouchDrag);
    document.removeEventListener('touchend', this.ajsData.endTouchDrag);
  }

  /**
   * The fraction (0-1) of the total width allocated to the left panel.
   */
  @Attribute('split-fraction')
  set splitFraction(value: number) {
    this.ajsData.splitFraction = value;
  }

  /**
   * Minimum width in pixels for the left panel.
   */
  @Attribute('min-left')
  set minLeftValue(value: number) {
    this.minLeft = value;
  }

  /**
   * Minimum width in pixels for the right panel.
   */
  @Attribute('min-right')
  set minRightValue(value: number) {
    this.minRight = value;
  }

  /**
   * Callback invoked when the user finishes resizing.
   * The expression receives the final fraction as its argument.
   */
  @Attribute('on-resize-end', expressionConverter)
  set onResizeEnd(value: ((fraction: number) => void) | null) {
    this.onResizeEndCb = value;
  }

  /**
   * When true, the splitter bar is non-interactive.
   */
  @Attribute('disabled', booleanConverter)
  set disabled(value: boolean) {
    this.disabledFlag = value;
  }

  /**
   * Minimum fraction (0-1) for the left panel.
   * Combined with {@link minLeftValue}; the larger value wins.
   */
  @Attribute('min-fraction-left')
  set minFractionLeftValue(value: number) {
    this.minFractionLeft = value;
  }

  /**
   * Minimum fraction (0-1) for the right panel.
   * Combined with {@link minRightValue}; the larger value wins.
   */
  @Attribute('min-fraction-right')
  set minFractionRightValue(value: number) {
    this.minFractionRight = value;
  }
}
/**
 * Injects the global styles for the vertical splitter once.
 */
const injectStyles = () => {
  if (!document.querySelector('style[aash-vertical-splitter-styles]')) {
    const style = document.createElement('style');
    style.setAttribute('aash-vertical-splitter-styles', '');
    style.textContent = `
.aash-vertical-splitter {
    display: flex;
    flex-direction: row;
    width: 100%;
    overflow: hidden;
}

.aash-splitter-panel {
    overflow: auto;
    min-width: 0;
}

.aash-splitter-bar {
    width: 4px;
    flex-shrink: 0;
    background: #999;
    border: none;
    cursor: col-resize;
    transition: background 0.15s;
}

.aash-splitter-bar--disabled {
    cursor: default;
    opacity: 0.4;
}`;
    document.head.appendChild(style);
  }
};

injectStyles();

customElements.define('aash2-vertical-splitter', AashVerticalSplitter);
