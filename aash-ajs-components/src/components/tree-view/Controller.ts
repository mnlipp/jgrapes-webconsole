import Alpine from 'alpinejs';

/**
 * A label supplier: either a static string or a function returning a string.
 * The function form allows dynamic labels that re-evaluate on access.
 *
 * @memberof module:AashTreeView
 */
export type LabelSupplier = string | (() => string);

/**
 * A node in the tree structure. Each node carries a unique segment identifier,
 * a display label, and an array of child nodes.
 *
 * @memberof module:AashTreeView
 */
export type TreeNode = {
  /**
   * Unique segment identifier within the parent's children list. Used as the
   * path element for navigation and focus tracking.
   */
  segment: string;
  /**
   * Display label. May be a static string or a function that returns the label,
   * enabling dynamic content such as translated or computed text.
   */
  label: LabelSupplier;
  /**
   * An optional label id rendered as `data-label-id`.
   */
  labelId?: string;
  /**
   * Child nodes. An empty or absent array makes the node a leaf. Nodes with
   * non-empty children are expandable.
   */
  children: TreeNode[];
};

/**
 * Veto callback for expand/collapse operations. Receives the current path, the
 * requested new expansion state, and the triggering DOM event. Return the
 * desired state: returning the current state (i.e. not changing it) vetoes
 * the toggle.
 *
 * @memberof module:AashTreeView
 */
export type ToggleVetoer = (
  /** Path from root to the node being toggled */
  path: string[],
  /** Requested expansion state (true = expand, false = collapse) */
  expand: boolean,
  /** The DOM event that triggered the toggle */
  event: Event
) => boolean;

/**
 * @internal Controller class managing tree state, keyboard navigation, and
 * expand/collapse logic.
 * @memberof module:AashTreeView
 */
export class Controller {
  private _roots: TreeNode[];
  private _domRoot: HTMLElement | null = null;
  private _onToggle: ToggleVetoer;
  private _onFocus: (path: string[]) => void;
  private _onSelected: (path: string[], event: Event) => void;
  private _singlePath: boolean;
  private _focusHolder: string[] = [];
  private _lastExpanded: string[] = [];

  constructor(
    roots: TreeNode[],
    onToggle: ToggleVetoer,
    onFocus: (path: string[]) => void,
    onSelected: (path: string[], event: Event) => void,
    singlePath: boolean
  ) {
    this._roots = Alpine.reactive(roots);
    if (roots.length > 0) {
      this._focusHolder.push(roots[0].segment);
    }
    this._onToggle = onToggle;
    this._onFocus = onFocus;
    this._onSelected = onSelected;
    this._singlePath = singlePath;
  }

  /** @internal Stores the DOM root element for descendant queries. */
  setDomRoot(root: HTMLElement) {
    this._domRoot = root;
  }

  /** @internal Returns the reactive root nodes array. */
  get roots() {
    return this._roots;
  }

  /**
   * @internal Builds the segment path from a DOM element up to the tree root.
   * Walks parent `<li>` elements, reading their Alpine data segments.
   * @param item the starting DOM element
   * @returns ordered path from root to the item
   */
  collectPath(item: HTMLElement): string[] {
    const path: string[] = [];
    let cur: HTMLElement | null | undefined = item;
    while (cur && cur.getAttribute('role')?.toLowerCase() !== 'tree') {
      if (cur.tagName.toLowerCase() === 'li') {
        const data = Alpine.$data(cur) as any;
        if (data.segment) {
          path.unshift(data.segment);
        }
      }
      cur = cur.parentElement ?? null;
    }
    return path;
  }

  /**
   * @internal Resolves a path to its tree node.
   * @param path segment path from root
   * @returns the node at the path, or null if not found
   */
  toNode(path: string[]): TreeNode | null {
    let node: TreeNode | null = null;
    let children = this._roots;
    for (const segment of path) {
      node = null;
      for (const child of children) {
        if (child.segment === segment) {
          node = child;
          children = node.children;
        }
      }
    }
    return node;
  }

  /**
   * @internal Finds the DOM element for a path.
   * @param path segment path from root
   * @returns the `<li>` element, or null if not found
   */
  toItemElement(path: string[]): HTMLElement | null {
    let list: HTMLElement | null = this._domRoot!.querySelector(":scope ul");
    let cur: HTMLElement | null = null;
    for (const segment of path) {
      cur = null;
      if (!list) {
        break;
      }
      for (const item of list!.querySelectorAll<HTMLElement>(":scope li")) {
        const data = Alpine.$data(item) as any;
        if (data.segment && data.segment === segment) {
          cur = item;
          list = item.querySelector(":scope ul");
          break;
        }
      }
    }
    return cur;
  }
  
  /**
   * @internal Gets the Alpine data object for the item at the path.
   * @param path segment path from root
   * @returns the Alpine data, or null if the item has no DOM element
   */
  toItemData(path: string[]): any | null {
    const item = this.toItemElement(path);
    if (!item) {
        return null;
    }
    return Alpine.$data(item) as any;
  }
  
  /**
   * @internal Moves the path to the next sibling. Mutates the path in place.
   * @param path current path (mutated on success)
   * @returns true if a next sibling exists
   */
  nextSibling(path: string[]): boolean {
    if (path.length === 0) {
      return false;
    }
    const lastSeg = path.pop()!;
    const nodes =
      path.length === 0 ? this._roots : this.toNode(path)!.children;
    for (let i = 0; i < nodes.length - 1; i++) {
      if (nodes[i].segment === lastSeg) {
        path.push(nodes[i + 1].segment);
        return true;
      }
    }
    path.push(lastSeg);
    return false;
  }

  /**
   * @internal Moves the path to the next visible item (depth-first).
   * Prefers first child if expanded, otherwise next sibling or ancestor sibling.
   * @param path current path (mutated)
   * @returns true if movement succeeded
   */
  nextDown(path: string[]): boolean {
    if (this.isExpanded(path)) {
      path.push(this.toNode(path)!.children[0].segment);
      return true;
    }
    if (this.nextSibling(path)) {
      return true;
    }
    while (path.length > 1) {
      path.pop();
      if (this.nextSibling(path)) {
        return true;
      }
    }
    return false;
  }

  /**
   * @internal Moves the path to the previous sibling. Mutates the path in place.
   * @param path current path (mutated on success)
   * @returns true if a previous sibling exists
   */
  prevSibling(path: string[]): boolean {
    if (path.length === 0) {
      return false;
    }
    const lastSeg = path.pop()!;
    const nodes =
      path.length === 0 ? this._roots : this.toNode(path)!.children;
    for (let i = nodes.length - 1; i > 0; i--) {
      if (nodes[i].segment === lastSeg) {
        path.push(nodes[i - 1].segment);
        return true;
      }
    }
    path.push(lastSeg);
    return false;
  }

  /**
   * @internal Moves the path to the previous visible item (depth-first).
   * Prefers last descendant of previous sibling, otherwise parent.
   * @param path current path (mutated)
   * @returns true if movement succeeded
   */
  prevUp(path: string[]): boolean {
    if (this.prevSibling(path)) {
      while (this.isExpanded(path)) {
        const node = this.toNode(path)!;
        path.push(node.children[node.children.length - 1].segment);
      }
    } else {
      if (path.length <= 1) {
        return false;
      }
      path.pop();
    }
    return true;
  }

  /**
   * @internal Checks whether the node at the path has children.
   * @param path segment path from root
   * @returns true if the node is expandable
   */
  isExpandable(path: string[]): boolean {
    const node = this.toNode(path);
    return !!(node && node.children && node.children.length > 0);
  }

  /**
   * @internal Checks whether the node at the path is currently expanded.
   * @param path segment path from root
   * @returns true if the node is expanded
   */
  isExpanded(path: string[]): boolean {
    return this.toItemData(path)?.expanded || false;
  }

  /**
   * @internal Toggles the expanded state of the node at the path.
   * Invokes the toggle vetoer and handles single-path sibling collapsing.
   * @param path segment path from root
   * @param event the triggering DOM event
   */
  toggleExpanded(path: string[], event: Event) {
    const data = this.toItemData(path);
    if (!data) {
        return;
    }

    // Single-path mode: expanding a different branch closes old first.
    if (this._singlePath && !data.expanded && this._lastExpanded
        && (path.length < this._lastExpanded.length
            || !this._lastExpanded.every(
              (value, index) => path[index] === value))) {
      this.toggleExpandedSinglePath(path, data, event);
      return;
    }

    // Normal (non-single-path or collapsing) case.
    const newState = this._onToggle(path, !data.expanded, event);
    if (newState === data.expanded) {
        return;
    }
    if (newState) {
        this._lastExpanded = path;
    }
    data.expanded = newState;
  }
  
  /**
   * @internal Handles toggle in single-path mode: fires a collapse callback
   * for the previously expanded path, then an expand callback for the new path.
   * Aborts if either callback vetoes. Restores old state on expand veto.
   * @param path segment path from root (the new node to expand)
   * @param data Alpine data object for the new node
   * @param event the triggering DOM event
   * @returns true if the toggle succeeded
   */
  private toggleExpandedSinglePath(path: string[], data: any,
      event: Event): boolean {
    const oldData = this.toItemData(this._lastExpanded);
    if (!oldData) {
        return false;
    }

    // 1. Ask to close the previously expanded path.
    const keepOldOpen = this._onToggle(this._lastExpanded, false, event);
    if (keepOldOpen) {
        return false;
    }

    // 2. Ask to expand the new path.
    const newState = this._onToggle(path, true, event);
    if (!newState) {
        // Expand vetoed: restore old path.
        oldData.expanded = true;
        return false;
    }

    oldData.expanded = false;
    this._lastExpanded = path;
    data.expanded = true;
    return true;
  }

  /**
   * @internal Fires the selection callback for the path.
   * @param path segment path from root
   * @param event the triggering DOM event
   */
  onSelected(path: string[], event: Event) {
    this._onSelected(path, event);
  }

  /**
   * @internal Checks whether the given path currently holds keyboard focus.
   * @param path segment path from root
   * @returns true if the path matches the focus holder
   */
  hasFocus(path: string[]): boolean {
    if (this._focusHolder.length !== path.length) {
      return false;
    }
    for (let i = 0; i < this._focusHolder.length; i++) {
      if (this._focusHolder[i] !== path[i]) {
        return false;
      }
    }
    return true;
  }

  /**
   * @internal Sets the keyboard focus to the node at the path.
   * Fires the focus callback when the path changes.
   * @param path segment path from root
   */
  setFocus(path: string[]) {
    if (this._focusHolder.length === path.length) {
      let foundDiff = false;
      for (let seg = 0; seg < path.length; seg++) {
        if (this._focusHolder[seg] !== path[seg]) {
          foundDiff = true;
          break;
        }
      }
      if (!foundDiff) {
        return;
      }
    }
    this._focusHolder.length = 0;
    this._focusHolder.push(...path);
    this._onFocus(path);
  }

  /** @internal Schedules a DOM focus update on the focused item element. */
  updateDomFocus() {
    requestAnimationFrame(() => {
      this.toItemElement(this._focusHolder)?.focus();
    });
  }

  /**
   * @internal Returns the aria-expanded value for the path.
   * @param path segment path from root
   * @returns "true" / "false" if expandable, undefined for leaf nodes
   */
  ariaExpanded(path: string[]): string | undefined {
    if (!this.isExpandable(path)) {
      // Usually, null would be returned and the attribute isn't rendered.
      // However, Alpine always renders aria-expanded, even if null (see
      // Alpine's attributeShouldntBePreservedIfFalsy).
      return undefined;
    }
    return String(this.isExpanded(path));
  }

  /**
   * @internal Replaces the tree roots and resets focus to the first root.
   * @param roots the new root nodes
   */
  resetState(roots: TreeNode[]) {
    this._roots = roots;
    this._focusHolder.length = 0;
    if (roots.length > 0) {
      this._focusHolder.push(roots[0].segment);
    }
  }
}
