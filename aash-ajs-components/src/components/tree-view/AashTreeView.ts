/**
 * Provides a tree view.
 *
 * @module AashTreeView
 */
import Alpine from 'alpinejs';
import { AashComponent, Attribute, Data, Renderer,
  expressionConverter, booleanConverter, functionConverter, createFragment
} from '../../AashUtil';
import { Controller, TreeNode, ToggleVetoer, LabelSupplier
} from './Controller';
// Force loading, defines web component and defintions
import './AashTreeViewGroup';
import './AashTreeViewItem';

// Reexport
export { ToggleVetoer } from './Controller';

/**
 * @internal AlpineJS reactive data definition for the tree view component.
 */
export interface TreeViewData {
  /** Controller instance managing tree state */
  ctrl: Controller;
  /** Collects the segment path from a DOM element to the tree root */
  collectPath: (el: HTMLElement) => string[];
  /** Resolves a node's label supplier to a string */
  label: (node: TreeNode) => string;
  /** Retrieves the optional label id */
  labelId: (node: TreeNode) => string | null;
  /** Click handler delegated to the controller */
  onClick: (event: Event) => void;
  /** Keyboard handler for tree navigation */
  onKey: (event: KeyboardEvent) => void;
  /** AlpineJS root element reference */
  $el: HTMLElement;
}


/**
 * @classdesc
 * Generates an accessible tree view with keyboard navigation following the
 * [WAI-ARIA Tree pattern](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/).
 *
 * Supports arrow keys (up/down for sibling navigation, left/right for
 * collapse/expand), Home/End for first/last item, and Enter/Space for
 * activation.
 *
 * The following properties can be set as HTML attributes:
 * - `roots` — array of root {@link TreeNode} objects
 * - `on-toggle` — Alpine expression for expand/collapse veto callback
 * - `on-focus` — Alpine expression for focus-change callback
 * - `on-selected` — Alpine expression for selection callback
 * - `single-path` — boolean flag for single-branch expansion mode
 *
 * Example:
 * ```html
 * <aash-tree-view id="myTree" single-path>
 * </aash-tree-view>
 * <script>
 *   const tree = document.getElementById('myTree');
 *   tree.roots = [
 *     { segment: 'a', label: 'A',
 *       children: [
 *         { segment: 'a1', label: 'A1', children: [] }
 *       ]}
 *   ];
 * </script>
 * ```
 *
 * For all nodes within the `roots` list or a `children` list, the
 * segment ids must be unique.
 * 
 * Label Replacement
 * -----------------
 * A node's text label can be replaced with arbitrary HTML by pairing a
 * `labelId` in the data with a nested template. Set the `labelId`
 * property on a {@link TreeNode} (e.g. `"labelId": "theApples"`).
 * Then nest a `<template>` element with `provides-label="theApples"`
 * as a direct child of the component. The template's content replaces
 * the default label `<span>` for that node.
 *
 * Example:
 * ```html
 * <aash2-tree-view
 *   roots='[{ "segment": "apples", "label": "Apples",
 *             "labelId": "theApples", "children": [] }]'>
 *   <template provides-label="theApples">
 *     <span><svg>...</svg> Apples</span>
 *   </template>
 * </aash2-tree-view>
 * ```
 *
 * @class AashTreeView
 */
@AashComponent()
export class AashTreeView extends HTMLElement {

  /** @internal Reactive state managed by AlpineJS */
  private readonly ajsData: TreeViewData;
  private contentObserver = new MutationObserver(() => {
      Alpine.nextTick(() => this.updateContent());
  });

  constructor() {
    super();
    const this_ = this;
    this.ajsData = Alpine.reactive({
      ctrl: new Controller(
        [],
        ((_path, newState, _event) => newState) as ToggleVetoer,
        () => {},
        () => {},
        false
      ),

      collectPath(el: HTMLElement): string[] {
        return this.ctrl.collectPath(el);
      },

      label(node: TreeNode): string {
        if (typeof node.label === 'function') {
          return node.label();
        }
        return node.label;
      },

      labelId(node: TreeNode): string | null {
        if (node.labelId) {
            return node.labelId;
        }
        return null;
      },

      onClick(event: Event) {
        this_.onClick(event);
      },

      onKey(event: KeyboardEvent) {
        this_.onKey(event);
      }
    } as TreeViewData);
  }

  protected connectedCallback() {
    this.ajsData.ctrl.setDomRoot(this);
  }
  
  protected disconnectedCallback() {
    this.contentObserver.disconnect();
  }
  
  @Data()
  protected data(): object {
    return this.ajsData;
  }

  /** @internal Renders the tree with Alpine directives. */
  @Renderer()
  protected render() {
    this.prepend(createFragment(this, 
      `<ul x-data="{}" role="tree" x-cloak>
        <template x-for="(node, index) in ctrl.roots" :key="node.segment">
          <li x-data="AashTreeViewItem" x-bind="AashTreeViewItem">
            <span :data-label-id="labelId(node)" x-text="label(node)"></span>
            <template x-if="node.children">
              <aash2-tree-view-group></aash2-tree-view-group>
            </template>
          </li>
        </template>
      </ul>`));
    this.updateContent();
  }

  private updateContent() {
    this.contentObserver.disconnect();

    const items = this.querySelectorAll('[data-label-id]');
    items.forEach(item => {
        let labelId = item.getAttribute("data-label-id")!;
        let provider = this.querySelector(
            ":scope > template[provides-label=" + labelId + "]")
        if (provider) {
            const content = (provider as HTMLTemplateElement)
                .content.cloneNode(true) as DocumentFragment;
            content.firstElementChild?.setAttribute("data-label-id", labelId);
            item.replaceWith(content);
        }
    });

    this.contentObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false,
    });
  }
  
  /**
   * @internal Handles click events on tree items. Sets focus and either
   * toggles expansion or fires the selection callback.
   * @param event the click event
   */
  onClick(event: Event) {
    const ctrl = this.ajsData.ctrl;
    const path = ctrl.collectPath(event.target as HTMLElement);
    ctrl.setFocus(path);
    if (ctrl.isExpandable(path)) {
      ctrl.toggleExpanded(path, event);
    } else {
      ctrl.onSelected(path, event);
    }
    ctrl.updateDomFocus();
  }
  
  /**
   * @internal Handles keyboard navigation within the tree. Supports arrow keys
   * for movement, Enter/Space for activation, and Home/End for first/last.
   * @param event the keyboard event
   */
  onKey(event: KeyboardEvent) {
    const ctrl = this.ajsData.ctrl;
    let path = ctrl.collectPath(event.target as HTMLElement);
    if (event.key === 'Enter' || event.key === ' ') {
      ctrl.setFocus(path);
      if (!ctrl.isExpandable(path)) {
        ctrl.onSelected(path, event);
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      if (ctrl.isExpandable(path)) {
        if (!ctrl.isExpanded(path)) {
          ctrl.toggleExpanded(path, event);
        } else {
          path.push(ctrl.toNode(path)!.children[0].segment);
          ctrl.setFocus(path);
          event.preventDefault();
          ctrl.updateDomFocus();
        }
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      if (ctrl.isExpanded(path)) {
        ctrl.toggleExpanded(path, event);
        return;
      }
      if (path.length > 1) {
        path.pop();
        ctrl.setFocus(path);
        event.preventDefault();
        ctrl.updateDomFocus();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      if (!ctrl.nextDown(path)) {
        return;
      }
      ctrl.setFocus(path);
      event.preventDefault();
      ctrl.updateDomFocus();
      return;
    }
    if (event.key === 'ArrowUp') {
      if (!ctrl.prevUp(path)) {
        return;
      }
      ctrl.setFocus(path);
      event.preventDefault();
      ctrl.updateDomFocus();
      return;
    }
    if (event.key === 'Home') {
      const roots = ctrl.roots;
      if (roots.length > 0) {
        path = [roots[0].segment];
        ctrl.setFocus(path);
        event.preventDefault();
        ctrl.updateDomFocus();
      }
      return;
    }
    if (event.key === 'End') {
      const roots = ctrl.roots;
      if (roots.length > 0) {
        path = [roots[roots.length - 1].segment];
        while (ctrl.nextDown(path)) {
          /* Everything happens in the condition. */
        }
        ctrl.setFocus(path);
        event.preventDefault();
        ctrl.updateDomFocus();
      }
    }
  }

  /**
   * Replaces the root tree nodes. Any selections in the previous tree
   * that have a path which is still valid in the new tree are left
   * intact.
   *
   * Usage: prefer a reactive binding over assigning roots imperatively
   * once data becomes available. For example, use
   * <aash2-tree-view x-effect="$el.roots = myData"> rather than
   * locating the element and setting its roots at that point. The effect
   * re-runs whenever the bound data changes and applies the data as soon
   * as the element is in the DOM, so the tree is correct no matter
   * whether the data arrives before or after the element is initialised.
   *
   * @param roots the new root nodes
   */
  @Attribute('roots')
  set roots(roots: TreeNode[]) {
    this.ajsData.ctrl.replaceRoots(roots);
  }

  /**
   * Resets focus to the first root, and closes all subtrees.
   */
  public reset() {
    this.ajsData.ctrl.reset();
  }

  /**
   * Sets the expand/collapse veto callback. The callback receives the current
   * path, the requested expansion state, and the triggering event. Return the
   * desired state to allow or deny the toggle.
   * @param onToggle the vetoer function
   */
  @Attribute('on-toggle', expressionConverter)
  set onToggle(value: ToggleVetoer) {
    (this.ajsData.ctrl as unknown as Record<string, unknown>)._onToggle =
      value;
  }

  /**
   * Sets the callback fired when keyboard focus moves to a node.
   * @param value handler receiving the focused path
   */
  @Attribute('on-focus', expressionConverter)
  set onFocus(value: (path: string[]) => void) {
    (this.ajsData.ctrl as unknown as Record<string, unknown>)._onFocus =
      value;
  }

  /**
   * Sets the callback fired when a leaf node is activated (click or Enter/Space).
   * @param value handler receiving the selected path and triggering event
   */
  @Attribute('on-selected', expressionConverter)
  set onSelected(value: (path: string[], event: Event) => void) {
    (this.ajsData.ctrl as unknown as Record<string, unknown>)._onSelected =
      value;
  }

  /**
   * When true, expanding a node automatically collapses any previously
   * expanded node on a different branch.
   */
  @Attribute('single-path', booleanConverter)
  set singlePath(value: boolean) {
    (this.ajsData.ctrl as unknown as Record<string, unknown>)._singlePath =
      value;
  }
}

customElements.define('aash2-tree-view', AashTreeView);
