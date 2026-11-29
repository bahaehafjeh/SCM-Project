# Improve Monthly Coverage Matrix Tooltip Interaction

Update the existing monthly coverage matrix inside the extraction status detail panel in SCM.

Currently, hovering over a monthly cell displays a tooltip containing the month, year, and extraction status. We need to add a clickable link to the corresponding Codal report inside this tooltip.

Replace the existing standard tooltip with an **Interactive Hover Card that supports Click to Pin**.

## 1. Hover Behavior

When the user hovers over a monthly cell, display a compact hover card containing:

- Full Persian month and year
- Exact date in YYYY/MM format
- Extraction status with its existing semantic color
- Original description, if available
- Clickable link: «مشاهده گزارش کدال»
- External link icon

Keep the existing tooltip appearance and visual style as much as possible.

The user must be able to move the cursor from the monthly cell into the hover card and click the Codal report link without the card disappearing.

Implement the following behaviors:

- Open delay: 200ms
- Close delay: 300ms
- Interactive and hoverable content
- Safe hover area between the cell and the card
- Prevent accidental switching to adjacent monthly cells while moving the cursor toward the card.
- Automatically adjust the card position to prevent clipping or overflow inside the scrollable detail panel.

## 2. Click to Pin

When the user clicks a monthly cell, pin the hover card and keep it open.

In the pinned state:

- Keep the same content and visual structure as the hover state.
- Highlight the selected monthly cell with a subtle primary-colored border.
- Display a small close icon inside the card.
- Allow the user to interact with the Codal report link freely.
- Do not close the card when the cursor leaves the selected cell or card.
- Do not replace the pinned content when hovering over another monthly cell.

Close or update the pinned card when:

- The user clicks another monthly cell.
- The user clicks outside the card.
- The user clicks the close icon.
- The user presses Escape.

Only one hover card or pinned card should be visible at a time.

## 3. Codal Report Link

Display the link at the bottom of the card, separated from the status and description by a subtle divider.

Link label:

«مشاهده گزارش کدال»

Use the existing primary blue color and a small external-link icon.

Open the actual corresponding Codal report in a new browser tab.

The report URL must belong to the exact symbol, table, month, and report version associated with the selected extraction record.

If multiple report versions exist, link to the version used for that extraction record, not automatically to the latest version.

If no valid report URL exists, display:

«گزارش در دسترس نیست»

Do not generate placeholder URLs or display a non-functional link.

## 4. Visual Design

Preserve the current SCM design system and Persian RTL layout.

- Card width: 240–280px
- Padding: 12–16px
- Border radius: 12px
- Internal spacing: 8–12px
- Typography: 12–13px
- External link icon: 14–16px
- White background
- Subtle border and shadow
- Existing semantic status colors

Do not add permanent icons or links inside the monthly matrix cells.

Do not change the matrix dimensions, month alignment, year labels, existing colors, or overall detail panel layout.

Avoid introducing additional modals or side panels.

## 5. Accessibility and Interaction

Support keyboard navigation, visible focus states, and Enter or Space to pin the card.

Ensure the Codal link is keyboard accessible.

On touch devices, tapping a monthly cell should directly open the pinned interactive card.

Preserve the matrix scroll position throughout the interaction.

## 6. Expected User Flow

Hover over a monthly cell → View date, status, description, and Codal link → Move the cursor into the card → Click the Codal report link.

Alternatively:

Click a monthly cell → Pin the card → Click the Codal report link.

Implement this interaction directly within the existing SCM interface. Do not redesign unrelated components or modify existing extraction logic.

The final result must be compact, visually consistent, accessible, and fully functional.
