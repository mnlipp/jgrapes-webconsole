/**
 * Provides a toggle switch element.
 *
 * @module AashToggleSwitch
 */
import Alpine from 'alpinejs';
import {
  AashComponent, Attribute, Data, Renderer,
  booleanConverter, expressionConverter
} from '../../AashUtil';

/**
 * @internal AlpineJS data definition for the toggle switch component.
 */
interface ToggleSwitchData {
  checked: boolean;
  disabled: boolean;
  change: (value: boolean) => void;
}

/**
 * Generates a toggle switch.
 *
 * The switch is a `<input type="checkbox" role="switch">` wrapped in a
 * `<label>`. The label provides the accessible name, which stays fixed as
 * the state changes. The `aria-checked` state is derived from the native
 * `checked` property by the browser, so it is never set by hand.
 *
 * The label text is provided as the element's content. An `<input>` can
 * also be provided by the consumer; in that case the component adopts it
 * and adds `type="checkbox"` and `role="switch"` if missing.
 *
 * Example:
 * ```html
 * <aash2-toggle-switch on-change="value => console.log(value)">
 *   Dark mode
 * </aash2-toggle-switch>
 * ```
 *
 * which generates the following HTML:
 *
 * ```html
 * <aash2-toggle-switch on-change="value => console.log(value)">
 *   <label>
 *     <span>Dark mode</span>
 *     <input type="checkbox" role="switch" x-model="checked"
 *            x-bind:disabled="disabled"
 *            @change="change($event.target.checked)">
 *   </label>
 * </aash2-toggle-switch>
 * ```
 *
 * Since the label, the span, and the input are unique within the
 * component, styling rules can select them without classes, e.g.
 * `aash2-toggle-switch label span` and
 * `aash2-toggle-switch label input`.
 *
 * The following properties can be set as HTML attributes:
 * - `checked` — boolean flag for the initial state
 * - `disabled` — boolean flag disabling the switch
 * - `on-change` — Alpine expression called with the new state on change
 *
 * @class AashToggleSwitch
 */
@AashComponent()
export class AashToggleSwitch extends HTMLElement {

  /** @internal Reactive state managed by AlpineJS */
  private readonly ajsData: ToggleSwitchData;
  /** @internal Change callback */
  private changeCallback: ((value: boolean) => void) | null = null;
  /** @internal True once the element is connected */
  private _ready = false;

  constructor() {
    super();
    const element = this;
    this.ajsData = Alpine.reactive({
      checked: false,
      disabled: false,
      change: (value: boolean) => element.notifyChange(value)
    } satisfies ToggleSwitchData);
  }

  connectedCallback() {
    this._ready = true;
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

    /* Look for a user-provided input and adopt it. */
    const container = this.ownerDocument.createElement('div');
    container.innerHTML = userContent;
    const userInput = container.querySelector('input');

    if (userInput) {
      userInput.remove();
      labelContent = container.innerHTML;
      if (userInput.getAttribute('type') !== 'checkbox') {
        userInput.setAttribute('type', 'checkbox');
      }
      if (!userInput.hasAttribute('role')) {
        userInput.setAttribute('role', 'switch');
      }
      userInput.setAttribute('x-model', 'checked');
      userInput.setAttribute('x-bind:disabled', 'disabled');
      userInput.setAttribute('@change', 'change($event.target.checked)');
      inputHtml = userInput.outerHTML;
    } else {
      labelContent = userContent;
      inputHtml = '<input type="checkbox" role="switch" x-model="checked"'
        + ' x-bind:disabled="disabled"'
        + ' @change="change($event.target.checked)">';
    }

    this.innerHTML =
      `<label>`
      + `<span>${labelContent}</span>`
      + inputHtml
      + `</label>`;
  }

  /**
   * The current state of the switch.
   */
  get checked(): boolean {
    return this.ajsData.checked;
  }

  /**
   * Sets the state of the switch.
   */
  @Attribute('checked', booleanConverter)
  set checked(value: boolean) {
    this.ajsData.checked = value;
    if (this._ready) {
      this.notifyChange(value);
    }
  }

  /**
   * Whether the switch is disabled.
   */
  @Attribute('disabled', booleanConverter)
  set disabled(value: boolean) {
    this.ajsData.disabled = value;
  }

  /**
   * The change callback invoked with the new state on every change.
   * For template usage, use the on-change attribute.
   */
  @Attribute('on-change', expressionConverter)
  set onChange(value: ((value: boolean) => void) | null) {
    this.changeCallback = value;
  }

  /**
   * Toggles the state of the switch.
   */
  toggle(): void {
    this.checked = !this.ajsData.checked;
  }

  /** @internal Invokes the change callback. */
  private notifyChange(value: boolean) {
    if (this.changeCallback) {
      this.changeCallback(value);
    }
  }
}

customElements.define('aash2-toggle-switch', AashToggleSwitch);