/**
 * Provides the components from the library.
 *
 * @module AashComponents
 */

/* Importing triggers customElements.define() registration. */
import './components/tablist/AashTablist';
import './components/dropdown-menu/AashDropdownMenu';
import './components/modal-dialog/AashModalDialog';
import './components/disclosure/AashDisclosureButton';
import './components/tree-view/AashTreeView';
import './components/accordion/AashAccordion';
import './components/vertical-splitter/AashVerticalSplitter';
import './components/toggle-switch/AashToggleSwitch';
import './components/slider/AashSlider';

export * from './AashUtil';
export { AashComponent, createFragment } from './AashUtil';
export { AashTablist } from './components/tablist/AashTablist';
export { AashDropdownMenu } from './components/dropdown-menu/AashDropdownMenu';
export { AashModalDialog } from './components/modal-dialog/AashModalDialog';
export { AashDisclosureButton } from './components/disclosure/AashDisclosureButton';
export { AashTreeView } from './components/tree-view/AashTreeView';
export { AashAccordion } from './components/accordion/AashAccordion';
export { AashVerticalSplitter }
  from './components/vertical-splitter/AashVerticalSplitter';
export { AashToggleSwitch }
  from './components/toggle-switch/AashToggleSwitch';
export { AashSlider }
  from './components/slider/AashSlider';
