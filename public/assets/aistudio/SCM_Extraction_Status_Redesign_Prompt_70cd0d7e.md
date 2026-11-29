# SCM — Extraction Status Table Redesign & Optimization

Act as a Senior Product Designer, Senior UX/UI Designer, and Senior Frontend Developer.

Review the existing SCM extraction status section and redesign its current tables using a scalable **Master–Detail pattern, expandable symbol groups, and a compact monthly coverage matrix**.

The primary objective is to simplify the user experience, eliminate repetitive information, improve visual hierarchy, and efficiently support datasets containing 1,000+ symbols and 10–30+ years of monthly records.

## 1. Existing Structure

### Table 1 — وضعیت هر جدول

This table displays the number of months in each extraction status for every symbol and its four associated data tables:

- خرید مواد اولیه
- تولید و فروش
- انرژی
- منابع و مصارف ارزی

Existing columns:

- نماد
- جدول
- استخراج شده
- نیازمند بررسی
- جدول در گزارش نیست
- استخراج ناموفق
- گزارش موجود نیست
- پردازش نشده

### Table 2 — خانه‌های غیر از استخراج‌شده

This table displays all monthly records with a status other than extracted. Existing columns:

- نماد
- جدول
- ماه
- وضعیت
- توضیحات

The current problem is that the same symbol, table name, status, and description are repeated for every monthly record, resulting in thousands of unnecessary rows.

## 2. Main Design Principles

- Preserve all existing data, columns, extraction statuses, and functionality.
- Reduce visual repetition without removing information.
- Connect the summary table and detailed monthly records through a Master–Detail interaction.
- Use progressive disclosure only where it improves usability.
- Minimize the number of clicks required to access information.
- Maintain the existing SCM design system, typography, colors, spacing, and components.
- Keep the entire interface in Persian with proper RTL alignment.
- Do not redesign unrelated sections of the application.
- Do not introduce unnecessary charts, KPI cards, or decorative elements.

## 3. Main Table — Expandable and Collapsible Symbol Groups

Keep all eight existing columns in the main table. Group the four associated data tables under their corresponding symbol. Instead of repeating the symbol name four times, display it once as a parent row.

### Collapsed Symbol State

Each symbol should appear as one compact summary row containing:

- Symbol name
- Expand/collapse chevron
- Number of associated tables in the table column
- Aggregated count for each of the six extraction statuses

Keep all aggregated values aligned with their corresponding status columns. Aggregated counts represent symbol-table-month records, not unique calendar months. The collapsed state must provide enough information for users to compare symbols without expanding every group.

### Expanded Symbol State

When the user expands a symbol, display its four associated tables underneath the parent row:

- خرید مواد اولیه
- تولید و فروش
- انرژی
- منابع و مصارف ارزی

Each child row displays its individual extraction status counts. Do not repeat the symbol name in every child row. Use subtle indentation, dividers, and background differences to establish a clear parent-child hierarchy. Keep the parent summary row visible when expanded. Multiple symbols must be independently expandable at the same time. Expanding or collapsing one symbol must not affect other symbols.

### Table-Level Controls

Provide compact actions for:

- باز کردن همه
- بستن همه

These actions should affect only the symbols on the current page. The entire «وضعیت هر جدول» section should also support collapse and expand. Preserve pagination, active filters, and expanded symbol states when collapsing the section.

### Default State

- Main table section: Expanded
- Individual symbol groups: Collapsed
- Detail panel: Closed
- All non-extracted records section: Collapsed

## 4. Interactive Status Cells

Make every non-zero extraction status count clickable. For example, when the user expands «بهپاک» and clicks the number 101 in the «جدول در گزارش نیست» column for «خرید مواد اولیه», open a detail side panel.

The selected cell must provide the following context:

- Symbol
- Data table
- Extraction status
- Active date range
- Number of matching records

The detail panel must display only records associated with this exact selection. Apply the same interaction to all six extraction statuses. Zero-value cells should remain non-interactive.

### Cell Interaction States

Design and implement Default, Hover, Selected, Keyboard Focus, and Zero / Disabled states.

Use a subtle background on hover and a clear border or background for the selected state. Do not place permanent icons inside every numeric cell, as this would create unnecessary visual noise.

Show a compact tooltip on hover: «برای مشاهده جزئیات کلیک کنید.»

When the user clicks another numeric cell, update the existing detail panel without requiring the user to close and reopen it.

## 5. Detail Side Panel — Master–Detail

Open the detail panel from the left side of the screen, respecting the existing Persian RTL layout. Use a non-modal side panel or split-view layout on sufficiently wide desktop screens, allowing users to continue interacting with the main table. On smaller desktop screens, use an overlay drawer to prevent excessive compression of the table columns.

Recommended panel width: 520–600px, adjusted according to the existing content area and design system.

### A. Panel Header

- Title: جزئیات وضعیت استخراج
- Close button
- Selected symbol
- Selected data table

Example: بهپاک / خرید مواد اولیه

### B. Status Summary

Display:

- Selected extraction status
- Number of matching months
- Total number of evaluated months
- Percentage of matching months
- Selected date range

Example:

- جدول در گزارش نیست
- ۱۰۱ ماه از ۱۲۰ ماه
- ۸۴٫۲٪

A subtle progress indicator may be used if it improves readability. Calculate all values dynamically from the actual dataset and active filters.

### C. Description

Display the relevant description once instead of repeating it for every month.

Example: «جدول خرید مواد اولیه در فایل کدال این دوره منتشر نشده است.»

If different monthly records have different descriptions, preserve their original descriptions. Display a shared description only when it is identical across the matching records. Otherwise, indicate that multiple descriptions exist and make each original description accessible through its corresponding month cell.

### D. Monthly Coverage Matrix

This is the primary visualization inside the detail panel. All years and months must be immediately visible after opening the panel, without requiring any additional clicks.

### E. Legend

Provide a compact legend explaining the meaning of the monthly cell states.

### F. Footer

Include:

- دریافت CSV
- تعداد موارد

The CSV export must contain all original monthly records matching the current selection, including their exact dates and original descriptions. Keep the panel header and footer fixed while allowing the content area to scroll vertically.

## 6. Monthly Coverage Matrix — Mandatory Design

Do not use expandable year accordions, year-level dropdowns, or additional clicks to reveal monthly records. The user must be able to identify every affected year and month immediately after clicking a status count in the main table.

### Matrix Structure

- Each row represents one Persian calendar year.
- Each column represents one Persian calendar month.
- Exactly 12 month columns must always be maintained.
- Display the year label at the beginning of each row.
- Display the number of matching months at the end of each row.
- Use one shared month header for the entire matrix.

The chronological month order must be RTL:

فروردین، اردیبهشت، خرداد، تیر، مرداد، شهریور، مهر، آبان، آذر، دی، بهمن، اسفند

Use compact month labels where necessary:

فر، ار، خر، تی، مر، شه، مه، آب، آذ، دی، به، اس

The full month names should be available through accessible labels and tooltips.

### Visual Behavior

Highlight all months matching the selected extraction status using its semantic color. For example, when the selected status is «جدول در گزارش نیست», highlight all matching months using the existing orange status color.

Months with other extraction statuses should use a subtle neutral background. The matrix must distinguish between:

- Matching selected status
- Other extraction statuses
- Months outside the selected date range
- Unknown or unavailable data

Neutral cells must not imply successful extraction. Use a small dot, subtle border, or another minimal visual indicator in addition to color for matching months. Avoid unnecessary icons inside all calendar cells.

### Month Interaction

Hovering over any monthly cell should display a tooltip containing:

- Full Persian month name
- Persian calendar year
- Exact date in YYYY/MM format
- Actual extraction status
- Original record description

Example:

آذر ۱۳۹۵ — ۱۳۹۵/۰۹

جدول در گزارش نیست

جدول خرید مواد اولیه در فایل کدال این دوره منتشر نشده است.

Clicking a month can optionally open a compact record-detail popover if additional information is necessary. However, clicking or hovering must not be required to identify the year, month, or whether the month matches the selected status.

Do not introduce a chevron beside individual years. Do not hide any monthly cells behind accordion interactions.

### Annual Counts

Display the number of matching months in each year at the end of its row. For example:

- ۱۳۹۵ — ۴ ماه
- ۱۳۹۶ — ۱۲ ماه
- ۱۳۹۷ — ۸ ماه

The sum of all annual counts must equal the selected status count in the main table for that specific symbol-table combination.

### Long Date Ranges

- For 10 years, display 10 year rows and 12 month columns.
- For 20 years, display 20 year rows and 12 month columns.
- For 30 or more years, maintain the same structure.

Only the number of rows should increase. Use vertical scrolling for longer date ranges. Keep the month header sticky during scrolling. Avoid horizontal scrolling inside the monthly matrix. Do not introduce additional pagination or year selection steps simply to reveal monthly records.

### Recommended Matrix Dimensions

| Element | Specification |
|---|---|
| Month cell height | 24–28px |
| Month cell gap | 3–4px |
| Cell border radius | 4px |
| Year label width | 44–48px |
| Annual count column width | 36–44px |
| Month header typography | 11–12px |
| Year label typography | 12–13px / Medium |

Use consistent alignment across all years and months.

## 7. Aggregated Symbol-Level Status Details

When the user clicks a status count in a collapsed symbol parent row, open the same detail side panel. Because the selected count may include records from multiple tables, display the information grouped by the four data tables.

Show:

- Symbol name
- Selected extraction status
- Total number of matching symbol-table-month records
- Breakdown of matching records by table

Each associated table should have its own clearly labeled Monthly Coverage Matrix. Display the relevant table name and matching count above each matrix.

Do not combine different data tables into a single ambiguous monthly cell. Do not count the same calendar month across multiple tables as a single record. All relevant matrices should be accessible through vertical scrolling without requiring individual table or year expansion.

## 8. All Non-Extracted Records

Remove the permanently expanded monthly detail table from the default page view. Preserve it as a separate compact, collapsible section below the main table.

Title: «موارد استخراج‌نشده»

Display:

- Total number of non-extracted records
- Expand/collapse chevron
- Action: مشاهده همه موارد

This section should remain collapsed by default. When expanded, display an optimized and aggregated table. Keep all five existing columns:

- نماد
- جدول
- ماه
- وضعیت
- توضیحات

### Aggregation Logic

Group records using: `Symbol + Table + Status + Original Description`.

Instead of generating one row for every month, display a single row for records sharing the same information.

Example:

| نماد | جدول | ماه | وضعیت | توضیحات |
|---|---|---|---|---|
| بهپاک | خرید مواد اولیه | ۱۰۱ ماه | جدول در گزارش نیست | جدول خرید مواد اولیه در فایل کدال منتشر نشده است. |

The month column should display the number of matching months. Clicking this number must open the same detail side panel with the complete Monthly Coverage Matrix, scoped to the exact selected record group.

Do not introduce a separate year dropdown or an additional date-expansion interaction. Group repeated symbol names and table names visually. Allow symbol groups to be expanded and collapsed independently. Keep the original monthly information accessible through the detail panel and CSV export. Provide independent pagination and relevant filters for this section while respecting the global page filters. Clearly distinguish the number of aggregated rows from the number of original monthly records.

## 9. Filters, Search, and Sorting

Reuse existing filters whenever possible. Support:

- Search by symbol
- Multi-select symbols
- Industry
- Data table type
- Date range
- Extraction status
- Sorting by status count

Apply the selected filters consistently to the main table, detail panel, and all non-extracted records section. If the user filters by an extraction status, show the relevant symbol-table combinations while preserving the other status columns for context. Preserve filters when opening or closing the detail panel. Avoid adding unnecessary filter controls that already exist elsewhere on the page.

## 10. Pagination and Large Dataset Management

The design must efficiently support more than 1,000 symbols. Paginate the main table by symbols instead of individual child rows.

Provide page-size options: ۱۰ نماد، ۲۵ نماد، ۵۰ نماد، ۱۰۰ نماد.

Default page size: 10 symbols.

Never split the four associated tables of a symbol across separate pages. Use server-side pagination, filtering, sorting, and aggregation. Use virtualization where necessary for large expanded datasets. Keep the table header sticky. Keep the symbol and table columns accessible during horizontal scrolling.

Preserve active filters, current page, expanded symbols, scroll position, and selected cell. Opening or closing the detail panel must not reset the main table.

## 11. Visual Design Requirements

Maintain the existing SCM visual identity and design system. The final interface should feel like a clean, professional enterprise analytical product.

Use Persian RTL layout, existing Persian typography, existing primary and semantic colors, clean white surfaces, subtle horizontal dividers, consistent spacing, compact table rows, clear visual hierarchy, consistent numeric alignment, and minimal visual noise.

Avoid excessive badges, unnecessary cards, heavy shadows, gradients, decorative icons, excessively colorful table cells, redundant descriptions, repeated headers, unnecessary nested interactions, and generic AI-generated dashboard aesthetics.

### Recommended UI Dimensions

Follow the existing design system first. Otherwise, use:

| Element | Specification |
|---|---|
| Table row height | 40–44px |
| Parent symbol row height | 44–48px |
| Table header height | 44px |
| Table typography | 12–13px |
| Section title | 16px / Semibold |
| Cell horizontal padding | 12px |
| Card padding | 16–24px |
| Card radius | 12px |
| Control radius | 8px |
| Side panel padding | 20–24px |
| Side panel width | 520–600px |

### Semantic Colors

Reuse the existing colors associated with extraction statuses:

| Status | Color role |
|---|---|
| استخراج شده | Success |
| نیازمند بررسی | Warning |
| جدول در گزارش نیست | Orange |
| استخراج ناموفق | Error |
| گزارش موجود نیست | Neutral |
| پردازش نشده | Muted neutral |

Do not classify missing source reports as technical extraction errors. Ensure accessible text contrast and clearly distinguish interactive values from disabled zero values.

## 12. Interaction States

Implement and verify the following states:

### Main Table

- Default
- Entire section collapsed
- Symbol collapsed
- Symbol expanded
- Multiple symbols expanded
- Expand all
- Collapse all
- Cell hover
- Cell selected
- Cell focus
- Zero-value cell
- Active filters
- Search without results
- Pagination

### Detail Panel

- Closed
- Open
- Switching between selected cells
- Individual table-level details
- Aggregated symbol-level details
- Monthly matrix with 10 years
- Monthly matrix with 20–30+ years
- Consecutive matching months
- Non-consecutive matching months
- Complete matching year
- Partial matching year
- Multiple original descriptions
- Month tooltip
- Optional month-detail popover
- Loading
- Empty
- Error with retry

### All Non-Extracted Records

- Collapsed
- Expanded
- Aggregated records
- Expanded symbol groups
- Month count selected
- Filtered results
- Pagination

### Responsive and Performance States

- Wide desktop
- Narrow desktop
- Split-view side panel
- Overlay drawer
- 1,000+ symbols
- Large historical date ranges

## 13. Technical and Data Integrity Requirements

Before implementing, inspect the existing codebase, components, extraction logic, data structures, and design tokens. Reuse existing components whenever possible.

Do not modify the extraction pipeline or unrelated business logic. Do not replace real data with mock data. Do not generate artificial dates or assume that consecutive months have identical statuses. Do not load all raw monthly records into the browser at once. Fetch detailed records on demand when a status cell or aggregated month count is selected.

Ensure that:

- Parent symbol totals match the sum of their associated table counts.
- Detail panel totals match the selected numeric cell.
- Highlighted monthly cells match the actual extraction records.
- Annual counts match the actual number of matching months.
- Percentages use the actual number of evaluated months.
- The selected date range is respected.
- Non-consecutive months are represented accurately.
- Original descriptions remain associated with their corresponding records.
- Unknown values are not incorrectly converted to zero.
- Months outside the selected range are visually distinguishable.
- Rapid cell selection does not display outdated request results.
- Keyboard navigation and focus management are supported.
- CSV exports preserve the original monthly records and their exact dates.

## 14. Final User Flow

The primary user flow should be:

**Main Table → Expand Symbol → Select Status Count → Open Side Panel → Immediately View All Years and Months**

Also support:

**Collapsed Symbol → Select Aggregated Status Count → View Table-Specific Monthly Matrices**

And:

**All Non-Extracted Records → Select Month Count → Open Side Panel → Immediately View All Years and Months**

The user should not need any additional clicks to reveal months after opening the detail panel. Expand/collapse interactions are appropriate for symbol groups and main sections, but not for individual calendar years.

## 15. Final Implementation

Implement the redesign directly within the existing SCM interface. Do not create an unrelated standalone dashboard. Keep all surrounding sections, navigation, extraction processes, and existing functionality unchanged.

The final implementation must be visually polished, fully functional, scalable, readable, and consistent with the existing SCM product.

Prioritize:

- Minimum interaction cost
- Maximum information clarity
- Reduced repetitive content
- Compact visual presentation
- Accurate data representation
- Scalable table architecture

Do not just provide recommendations, explanations, or static mockups. Implement the actual UI and interactions within the existing project.
