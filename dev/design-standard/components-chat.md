# Design standard: Components for a chat

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The rules for the use of these components are IM-1 and IM-2 in
[`implementation.md`](implementation.md). The other components are in section 21 of
[`components.md`](components.md) and section 22 of [`components-charts.md`](components-charts.md).

## 23. Components for a chat

Use these components for a chat with Claude ([PT-14](../design/patterns.md#pt-14-chat-with-claude-in-a-page)).
The chat also uses these rows of section 21: "Facts of one object (PT-14, BU-5)" and
"Waiting in a small area (ST-4, PT-14)".

| Pattern | Component | EUI page |
| --- | --- | --- |
| Messages of a chat (PT-14) | `EuiCommentList` with `aria-label`, and `comments` or `EuiComment` children. `EuiComment` with `username`, `timestamp`, `event`, `actions`, `children`, `eventColor`, `timelineAvatar` and `timelineAvatarAriaLabel` on each comment. A message is a regular comment (with `children`, `eventColor` `subdued`). A state or an event is an update comment (without `children`). The text is in `EuiText` with `size="s"`. An action of a comment is an `EuiButtonIcon` with an accessible name (A-11) | `components/display/comment-list/` |
| Two parts with a handle between them (PT-14) | `EuiResizableContainer` with `direction="vertical"` and a fixed height in `style`. Its render function gives `EuiResizablePanel` and `EuiResizableButton`. Each panel has `initialSize` in percent, `minSize` and, if it scrolls, `tabIndex={0}`. The input panel has `color="subdued"` | `components/containers/resizable-container/` |
| Examples for a text field (PT-14, H-18) | `EuiComboBox` with `singleSelection={{ asPlainText: true }}`, `options`, `selectedOptions` and `onChange`, in an `EuiFormRow` with a `label`. `onCreateOption` and `customOptionText` only if the combo box is the only field of the value: then the `helpText` tells that an own value is possible. The EUI page does not show a selected example that goes into a text area: this combination is a decision of [ADR 0013](../adr/0013-plan-from-a-chat-with-claude.md) | `components/forms/selection/combo-box/` |
