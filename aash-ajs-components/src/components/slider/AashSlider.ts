/**
 * Provides a slider element.
 *
 * @module AashSlider
 */
import Alpine from 'alpinejs';
import {
  AashComponent, Attribute, Data, Renderer,
  aashId, booleanConverter, expressionConverter
} from '../../AashUtil';

/**
 * @internal AlpineJS data definition for the slider component.
 */
interface SliderData {
  value: number;
  min: number;
  max: number;
  /** The stepping value; "any" is allowed (HTML range attribute). */
  step: number | string;
  disabled: boolean;
  /** The value position as a percentage of the track (0-100). Used by
   *  styling to paint the filled part of the track. */
  progress: () => number;
  change: (value: string) => void;
  changed: (value: string) => void;
  valueText: (value: number) => string;
}

/**
 * Generates a slider.
 *
 * The slider is a `<input type="range">` wrapped in a `<label>`. The
 * label provides the accessible name. The native range input supplies
 * the `role="slider"` and maps `value`, `min`, and `max` to
 * `aria-valuenow`, `aria-valuemin`, and `aria-valuemax`, so these are
 * never set by hand. The keyboard contract (arrow keys, Home, End,
 * Page Up/Down) and the click-to-set behaviour come with the native
 * element.
 *
 * The label text is provided as the element's content. An `<input>` can
 * also be provided by the consumer; in that case the component adopts it
 * and adds `type="range"` if missing. Its own `min`, `max`, `value`,
 * `step`, and `disabled` attributes are honoured unless the component
 * specifies them itself.
 *
 * If no label text is provided as content, no internal label is
 * rendered; the label can then be placed outside the component with
 * `<label for="...">`. The id to reference is given with the
 * `input-id` attribute.
 *
 * A `<datalist>` providing suggested values (tick marks) can be placed
 * inside the component: it is then used as the slider's list and gets
 * a unique id assigned if it has none. The `list` attribute serves the
 * same purpose for a datalist elsewhere in the document and applies
 * only when there is no internal datalist.
 *
 * Because the native tick marks are not painted once the track is
 * custom-styled (and never in firefox), the component draws them as
 * inline spans positioned like the thumb, with the option label (if
 * any) shown below each mark.
 *
 * Example:
 * ```html
 * <aash2-slider min="0" max="100" step="5"
 *     on-change="value => console.log(value)"
 *     on-changed="value => console.log('committed', value)">
 *   Volume
 * </aash2-slider>
 * ```
 *
 * which generates the following HTML:
 *
 * ```html
 * <aash2-slider ...>
 *   <label>
 *     <span>Volume</span>
 *     <input type="range" x-model.number="value"
 *            x-bind:min="min" x-bind:max="max" x-bind:step="step"
 *            x-bind:disabled="disabled"
 *            :style="{'--aash-slider-progress': progress() + '%'}"
 *            @input="change($event.target.value)"
 *            @change="changed($event.target.value)">
 *   </label>
 * </aash2-slider>
 * ```
 *
 * Since the label, the span, and the input are unique within the
 * component, styling rules can select them without classes, e.g.
 * `aash2-slider label input`.
 *
 * The following properties can be set as HTML attributes:
 * - `value` — the current value (defaults to the middle of the range)
 * - `min` — the minimum value (default 0)
 * - `max` — the maximum value (default 100)
 * - `step` — the stepping value (default 1)
 * - `disabled` — boolean flag disabling the slider
 * - `input-id` — id of the inner input, for labelling it with a
 *   `<label for="...">` outside the component
 * - `list` — id of a `<datalist>` providing suggested values (tick
 *   marks) for the slider. A `<datalist>` placed inside the
 *   component is used as the list (it gets a unique id assigned if it
 *   has none); the `list` attribute applies when there is no
 *   internal datalist.
 * - `on-change` — Alpine expression called with the new value on every
 *   change (fires during dragging and on each key press)
 * - `on-changed` — Alpine expression called with the new value when the
 *   user commits a change (the native `change` event)
 * - `value-text` — optional Alpine expression `(value) => string` that
 *   maps the numeric value to the string announced by assistive
 *   technology (`aria-valuetext`)
 *
 * @class AashSlider
 */
@AashComponent()
export class AashSlider extends HTMLElement {

  /** @internal Reactive state managed by AlpineJS */
  private readonly ajsData: SliderData;
  /** @internal Live change callback */
  private changeCallback: ((value: number) => void) | null = null;
  /** @internal Commit callback */
  private changedCallback: ((value: number) => void) | null = null;
  /** @internal Value-text mapping for aria-valuetext */
  private valueTextCallback: ((value: number) => string) | null = null;
  /** @internal Id for the inner input (external labelling) */
  private inputIdValue = '';
  /** @internal Id of the datalist providing tick marks */
  private listValue = '';
  /** @internal True once the element is connected */
  private _ready = false;

  constructor() {
    super();
    const element = this;
    this.ajsData = Alpine.reactive({
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      disabled: false,
      change: (value: string) => element.notifyChange(parseFloat(value)),
      changed: (value: string) => element.notifyChanged(parseFloat(value)),
      progress: () => {
        const span = element.ajsData.max - element.ajsData.min;
        if (span <= 0) {
          return 0;
        }
        const frac = (element.ajsData.value - element.ajsData.min) / span;
        /* Round away floating point noise (e.g. 55.00000000000001). */
        return Math.round(Math.min(100, Math.max(0, frac * 100)) * 1e6) / 1e6;
      },
      valueText: (value: number) => String(value)
    } satisfies SliderData);
  }

  connectedCallback() {
    this._ready = true;
    /* The initial aria-valuetext cannot be applied synchronously --
     * the expression is evaluated on the next tick, when the Alpine
     * scope is ready. */
    Alpine.nextTick(() => this.syncValueText());
  }

  @Data()
  protected data(): object {
    return this.ajsData;
  }

  /** @internal Renders the label and the input. */
  @Renderer()
  protected render() {
    const userContent = this.innerHTML;
    let inputHtml: string;
    let labelContent: string;
    let valueAdopted = false;

    /* Look for a user-provided input and adopt it. */
    const container = this.ownerDocument.createElement('div');
    container.innerHTML = userContent;
    const userInput = container.querySelector('input');

    /* A datalist inside the component is the slider's list; give it
       an id if it has none. */
    const dataList = container.querySelector('datalist');
    if (dataList) {
      dataList.remove();
      if (!dataList.hasAttribute('id')) {
        dataList.setAttribute('id', aashId());
      }
    }
    const listId = dataList ? dataList.getAttribute('id') : this.listValue;
    const listElement = dataList ?? (listId
      ? this.ownerDocument.getElementById(listId) : null);

    if (userInput) {
      userInput.remove();
      labelContent = container.innerHTML;
      /* Honour the user's own attributes unless the component
       * specifies them itself. */
      for (const name of ['min', 'max', 'step'] as const) {
        if (!this.hasAttribute(name)) {
          const v = userInput.getAttribute(name);
          if (v !== null) {
            (this.ajsData as any)[name] =
              name === 'step' ? v : parseFloat(v);
          }
        }
      }
      if (!this.hasAttribute('value')) {
        const v = userInput.getAttribute('value');
        if (v !== null && !isNaN(parseFloat(v))) {
          this.ajsData.value = parseFloat(v);
          valueAdopted = true;
        }
      }
      if (!this.hasAttribute('disabled')
          && userInput.hasAttribute('disabled')) {
        this.ajsData.disabled = true;
      }
      if (userInput.getAttribute('type') !== 'range') {
        userInput.setAttribute('type', 'range');
      }
      if (!userInput.hasAttribute('id') && this.inputIdValue) {
        userInput.setAttribute('id', this.inputIdValue);
      }
      if (!userInput.hasAttribute('list') && listId) {
        userInput.setAttribute('list', listId);
      }
      userInput.setAttribute('x-model.number', 'value');
      userInput.setAttribute('x-bind:min', 'min');
      userInput.setAttribute('x-bind:max', 'max');
      userInput.setAttribute('x-bind:step', 'step');
      userInput.setAttribute('x-bind:disabled', 'disabled');
      userInput.setAttribute(':style',
        "{'--aash-slider-progress': progress() + '%'}");
      userInput.setAttribute('@input', 'change($event.target.value)');
      userInput.setAttribute('@change', 'changed($event.target.value)');
      inputHtml = userInput.outerHTML;
    } else {
      labelContent = container.innerHTML;
      inputHtml = '<input type="range" x-model.number="value"'
        + (this.inputIdValue ? ` id="${this.inputIdValue}"` : '')
        + (listId ? ` list="${listId}"` : '')
        + ' x-bind:min="min" x-bind:max="max" x-bind:step="step"'
        + ' x-bind:disabled="disabled"'
        + ` :style="{'--aash-slider-progress': progress() + '%'}"`
        + ' @input="change($event.target.value)"'
        + ' @change="changed($event.target.value)">';
    }

    if (!this.hasAttribute('value') && !valueAdopted) {
      /* Default value: the middle of the range (spec algorithm). */
      this.ajsData.value = this.ajsData.min
        + (this.ajsData.max - this.ajsData.min) / 2;
    }

    /* The input (and its tick marks) are wrapped in a span so the
       tick marks can be positioned relative to the input box. */
    const controlHtml = `<span>`
      + inputHtml + this.renderTicks(listElement) + `</span>`;
    if (labelContent.trim() === '') {
      /* No label text inside -- the label is provided outside the
       * component with `<label for="...">`. */
      this.innerHTML = controlHtml;
    } else {
      this.innerHTML =
        `<label>`
        + `<span>${labelContent}</span>`
        + controlHtml
        + `</label>`;
    }
    if (dataList) {
      this.append(dataList);
    }
  }

  /**
   * @internal Builds the tick marks for the referenced datalist.
   *
   * The native tick marks are not painted once the track is
   * custom-styled (and never in firefox), so the component draws them
   * as inline spans positioned like the thumb.
   */
  private renderTicks(list: HTMLElement | null): string {
    if (!list || list.tagName !== 'DATALIST') {
      return '';
    }
    const options = (list as HTMLDataListElement).options;
    const min = this.ajsData.min;
    const span = this.ajsData.max - min;
    if (span <= 0) {
      return '';
    }
    const entries = Array.from(options)
      .map((option) => {
        const value = parseFloat(option.value);
        if (isNaN(value)) {
          return '';
        }
        const frac = Math.min(1, Math.max(0, (value - min) / span));
        const label = option.label.trim();
        return `<span style="--aash-tick: ${frac}">`
          + `<span></span>`
          + (label ? `<span>${label}</span>` : '')
          + `</span>`;
      })
      .join('');
    return `<span aria-hidden="true">${entries}</span>`;
  }

  /**
   * The current value of the slider.
   */
  get value(): number {
    return this.ajsData.value;
  }

  /**
   * Sets the value of the slider.
   */
  @Attribute('value')
  set value(value: number) {
    this.ajsData.value = value;
    if (this._ready) {
      this.notifyChange(value);
    }
  }

  /**
   * The minimum value of the slider.
   */
  @Attribute('min')
  set min(value: number) {
    this.ajsData.min = value;
  }

  /**
   * The maximum value of the slider.
   */
  @Attribute('max')
  set max(value: number) {
    this.ajsData.max = value;
  }

  /**
   * The stepping value of the slider.
   */
  @Attribute('step')
  set step(value: number | string) {
    this.ajsData.step = value;
  }

  /**
   * Whether the slider is disabled.
   */
  @Attribute('disabled', booleanConverter)
  set disabled(value: boolean) {
    this.ajsData.disabled = value;
  }

  /**
   * The id of the inner input. Use it with a `<label for="...">`
   * outside the component when no label text is provided as the
   * component's content.
   */
  @Attribute('input-id')
  set inputId(value: string) {
    this.inputIdValue = value;
  }

  /**
   * The id of a `<datalist>` providing suggested values (tick marks)
   * for the slider. Copied to the inner input.
   */
  @Attribute('list')
  set list(value: string) {
    this.listValue = value;
  }

  /**
   * The callback invoked with the new value on every change. For
   * template usage, use the on-change attribute.
   */
  @Attribute('on-change', expressionConverter)
  set onChange(value: ((value: number) => void) | null) {
    this.changeCallback = value;
  }

  /**
   * The callback invoked with the new value when the user commits a
   * change. For template usage, use the on-changed attribute.
   */
  @Attribute('on-changed', expressionConverter)
  set onChanged(value: ((value: number) => void) | null) {
    this.changedCallback = value;
  }

  /**
   * The expression mapping the numeric value to the string announced
   * by assistive technology. For template usage, use the value-text
   * attribute.
   */
  @Attribute('value-text', expressionConverter)
  set valueText(value: ((value: number) => string) | null) {
    this.valueTextCallback = value;
  }

  /** @internal Invokes the change callback and syncs aria-valuetext. */
  private notifyChange(value: number) {
    this.syncValueText(value);
    if (this.changeCallback) {
      this.changeCallback(value);
    }
  }

  /** @internal Invokes the changed callback. */
  private notifyChanged(value: number) {
    if (this.changedCallback) {
      this.changedCallback(value);
    }
  }

  /** @internal Updates aria-valuetext if a value-text mapping exists. */
  private syncValueText(value?: number) {
    if (!this.valueTextCallback) {
      return;
    }
    const input = this.querySelector('input');
    if (!input) {
      return;
    }
    let text: unknown;
    try {
      text = this.valueTextCallback(this.ajsData.value);
    } catch (e) {
      /* The expression is not evaluated yet -- retry on the next tick. */
      Alpine.nextTick(() => this.syncValueText(value));
    }
    if (typeof text === 'string') {
      input.setAttribute('aria-valuetext', text);
    }
  }
}

customElements.define('aash2-slider', AashSlider);