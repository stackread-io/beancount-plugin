# Design standard: Charts

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 9. Charts: general rules

### System

- **D-1** All charts must look and behave as parts of one system. Use the same positions, styles
  and interactions for the same elements in all charts. Charts must also agree with the other
  components of the page.
- **D-2** Use the chart theme of the component library for the light and the dark mode. Do not
  make a new theme. Change only the values that a rule in this standard requires.
- **D-3** Each detail of a chart must have a meaning. Remove decoration that has no meaning.

### Order of information

- **D-1a** All charts on a page use the same palette, the same panel style (white panel, small
  corner radius, light shadow), the same font sizes and the same grid style.
- **D-4** Show the most important information first and with the strongest weight. Position and
  font weight must give the same message. Example: if a label comes before its value, the label
  is more important. Then do not show the value with more weight than the label.
- **D-4a** Labels in treemaps and pie charts: put the category name on the first line in bold
  text. Put the value on a second line under it in regular text. Incorrect: the name in regular
  text and the value in bold text on the same line.

### Titles and labels

- **D-5** Each chart has a title that tells what the user sees. The title must not be too weak to
  see and must not be too strong for the balance of the page.
- **D-6** Charts that have their own title (for example a metric) and charts that get a title from
  the panel (for example a line chart) must look the same when they are next to each other.
  - Exception: the title of a metric tile keeps the size of the library (C-21a, PG-22).
- **D-6a** Panel header layout: the title in the upper-left corner in bold text. An optional
  subtitle directly under the title in regular text, for example "Based on the selected time
  range". An optional value or an icon in the upper-right corner. The chart starts under the
  header. Instead of the value or the icon, the upper-right corner can hold one link with a verb
  and a noun and an arrow icon (CR-2, A-4): "Verlauf ansehen".
- **D-7** Write a title that tells all that is necessary: the measure, the unit, the period and
  the split. Then you can remove axis titles. If the number of series changes, change the title.
  Example: "Number of calls by type".
- **D-8** Remove titles that repeat information that the chart already shows.
- **D-9** Remove words that repeat in many titles or labels. Example: if all charts show usage,
  do not write "usage" in each title.
- **D-9a** Do not put prefixes or data-source names in brackets into a title. Incorrect:
  "[Flights] Delays" with the axis titles "Flights" and "Hours". Correct: "Delayed flights per
  hour" without axis titles.

### Axes

- **D-10** Put a label for a time (date, hour, minute) directly at its grid line. The label tells
  that the period starts at this line.
- **D-11** Put a label for a category (a country, a series) in the center of its element.
- **D-10a** Align a time label to the left, so that it starts at its grid line. Center a category
  label under its bar.
- **D-12** For time axes, use two levels. The first level shows the small time steps. The second
  level shows the context: the year, the month or a larger unit. A month axis that covers more
  than one calendar year has the year as its second level. If the axis covers one calendar
  year, the title names the year, and the axis has one level (D-14). This is an exception to
  D-12a.
- **D-12a** Draw the second level as a darker grid line that continues under the axis. Put its
  label (for example "July 2023") under the first-level labels, at the right side of the line.
  Draw the first level as light grid lines. If there is only one context, put it as a second line
  under the first tick label. Example: "10:00:00" and under it "May 15, 2023".
- **D-13** Show times in a usual format: hours and minutes, not milliseconds.
- **D-14** If all ticks have a common part (for example the same day), show only the different
  part in the ticks. Show the common part in the axis title.
- **D-15** Put sufficient space between ticks. Format large numbers short: 12k instead of 12000.
- **D-16** Use the minimum number of decimal places. Use a table when the user needs exact values.

### Legends and tooltips

- **D-17** Show a legend only for more than one series.
- **D-18** If a different element on the page already tells which color is which series, remove
  the legend. Example: two metrics with the background colors of the two series ("Inbound" light
  blue, "Outbound" dark blue) next to a bar chart with these two series.
- **D-38** Give each chart over time a rollover. When the pointer is on a date, the tooltip shows
  the date (F-8, F-10) and the value of each series at that date in whole euros (F-5), in the
  order of the legend. Highlight the points of the date. Do not draw a vertical line or a band at
  the pointer: the pointer stays the normal pointer. The sparkline has no tooltip (C-20). The
  rollover has no keyboard access: the accessible name and the description give the message
  (D-31, D-33). Example: the pointer on "Juli 2026" shows "Juli 2026", "Ausgegeben 2.812 €" and
  "Budget 2.600 €".

### Color

- **D-19** Use color to tell categories apart, to show a quantity or a density, and to mark
  important data. Do not use many colors in one chart. Many colors cause noise.
- **D-20** For series that are different categories, use the palette for color-blind users. Its
  colors are in contrast and do not suggest an order of size.
- **D-21** For a quantity, use one color from light (small value) to dark (large value). Divide the
  values into steps. Do not use a continuous gradient.
- **D-22** For a trend (better or worse), use two colors that go in opposite directions. The
  darkest colors are at the two ends. The center is neutral.
- **D-23** To mark important data, show all other series in a neutral color and the important
  series in one accent color. Examples: the average as a dark line, the single hosts as light
  lines of the same hue. One metric with an accent background and white text, the other metrics
  on white.
  Show a budget or a plan as a dashed step line in a dark neutral color: one level for each
  value, with the step halfway between two dates, 2.5 px wide, drawn on top of the other series. Then it differs in shape from an actual
  line with the same values (CR-4). Where the values are equal, the lines still overlap: the
  tooltip shows both values (D-38).
- **D-24** If series belong to groups, give all series of a group the same color. Use different
  shapes or line styles in the group.
- **D-25** If a brand needs different colors, use very few colors. Use the same colors in all
  charts. Do the accessibility checks again.
- **D-26** Do not use more than 5 series in one chart if they are not in groups.

### Size

- **D-27** Do not make a chart too narrow or too low. Time series need a horizontal format. A
  scatter plot can be square. Incorrect: a time series in a narrow, high panel that compresses the
  lines. Correct: the same time series in a wide panel.
- **D-28** At full width, show all necessary details: axes, tick labels, axis titles and legend.
- **D-29** When the container is smaller, make the chart simpler. Do these steps in sequence.
  The widths are approximate start values, as a percentage of the full width:
  1. Below 55 %: move the legend from the right side to the bottom.
  2. Below 50 %: when the tick labels touch, remove them. Show the range in the axis title, for
     example "12.3. 10:00–14:00".
  3. Below 40 % and more than 20 points: show fewer points, for example half the number of
     intervals. Remove the dots from line charts.
  4. Below 33 %: remove the value axis labels. Show only the key values as annotations.

  A panel of a shared chart component keeps the legend under the chart at each width. Then the
  layout of the chart does not change when the panel changes its width. Steps 2 to 4 apply.
- **D-30** In a small container, the chart can change to a simpler chart type that is easier to
  read. Cut long titles at the end with an ellipsis. Example: a group of bullet charts becomes a
  group of metrics when the container becomes too small.

### Accessibility of charts

- **D-31** Give each chart an accessible name. Use a hidden label, or link the chart to its
  visible title.
- **D-32** If a chart is the main content of the page, or if some charts are more important than
  others, give the accessible name a heading level.
- **D-33** Give each chart an accessible description that tells the main message. The automatic
  summary tells only the chart type. Turn it off when you give your own description. If you give
  a hidden description and a linked description, the linked description is used.
- **D-34** If the chart type can show its data as a hidden table, give the table a caption. The
  caption adds the information that the table alone does not give.
- **D-35** For area charts, bar charts and histograms, you can add a texture to the fill. Use it
  when color alone separates the series (A-10).
- **D-36** For gauges and goals, give each color band a label with its meaning.
- **D-37** Show projected values of a time series in the hue of their actual series. Give
  projected bars a texture (D-35) and projected lines a dashed line. Give the projected values
  their own name in the legend: "Erwartet bis Monatsende". Do not use color as the only signal
  (CR-4).
  A projected line starts with a joint: a dashed segment from the last actual value to the first
  projected value. The joint has no tooltip and no legend entry: the tooltip shows a projected value only
  from its first projected date. A projected part with one point and no actual value before it
  shows its point.

## 10. Charts: types

### Selection

- **C-1** Each chart type has properties that help or hide data. Select the type that shows the
  data most clearly. Example: an area chart hides small values because the lines go diagonally.
  A stacked bar chart shows them better.
- **C-2** The same message can come from different chart types. Example: a heat map and a bar
  chart can both show the status of a system. Select the type that is easiest to read in the
  context.
- **C-2a** Do not show two series as overlapping areas when the difference between them is small.
  The small difference becomes invisible. Show them as stacked bars: the small part is a dark
  segment on top of the light main part.

### Time series

- **C-3** Use a time series to show data over a period: trends and comparisons between
  categories.
- **C-4** Show each series over time as a line by default. Use bars only with a reason, for
  example stacked parts (C-5, C-2a). Write the reason in a code comment.
- **C-5** Do not stack line charts. Stacking shows accumulation, but it hides small differences.
  If you must show accumulation, use stacked bars.

### Categories

- **C-6** To compare different categories, use a bar chart. Do not use a line chart. A line
  suggests time.
- **C-7** Sort the bars by value, from large to small, if the categories have no natural order.
- **C-8** If the category labels need more space, turn the chart 90 degrees: horizontal bars.
- **C-9** Show value labels on the bars only if the exact values are very important. Value labels
  add detail and make the chart more difficult to read.

### Part of a whole: pie and donut

- **C-10** Use a pie or a donut chart only when:
  - there are 6 slices or fewer, and
  - the values are near 25 %, 50 % or 75 %, or one category is much larger than the others.
- **C-11** Do not use a pie or a donut chart when:
  - the user must compare the size of slices,
  - there are more than 6 slices,
  - you must compare more than one data set (use bars with percentages),
  - there are negative values.
- **C-12** Put the labels in the slices or directly next to them. You can add the values. For many
  small slices or long labels, use a legend in table format with the values aligned to the right.
- **C-13** You can put small slices together into one slice "Other". Make sure that "Other" does
  not become the largest slice and hide the message.
- **C-14** Start at the 12 o'clock position with the largest slice, in the clockwise direction.
  Put the other slices after it in decreasing size. If the categories have a natural order (low
  to high, good to bad), use that order.
  Note: the EUI source text gives the clockwise direction first and then a counterclockwise order.
  This standard uses the clockwise direction for all slices.
- **C-15** Do not pull out a slice and do not make one slice larger. This causes errors in
  reading.
- **C-16** You can use the empty center of a donut chart for related information.
- **C-16a** The better alternative to most pie, donut and sunburst charts is a bar chart. A stacked
  bar for each category shows the parts and the real values.
- **C-16b** Show percentages only in stacked bars. Percentages on bars that are not stacked have
  no meaning.
- **C-16c** Show stacked bars as percentages (each bar 100 %) only if each category has the same
  total, or if the data are already percentages. If the totals are different, the percentage view
  hides the real sizes and is misleading.

### Hierarchy: sunburst and treemap

- **C-17** Use a sunburst or a treemap to show a hierarchy and a general comparison. Do not use
  them for trends or for exact comparison of values.

### Sparkline

- **C-18** Use a sparkline as a small summary when the exact values are not important.
- **C-19** A sparkline has one series and 12 values or fewer.
- **C-20** Remove ticks, labels, tooltips, the grid, the legend and the dots. The text next to the
  sparkline gives the context.

### Metric (one large value)

- **C-21** Use a metric to show one value: a count, a percentage, a sum, an average or a status.
  It answers questions such as "How many users are online now?".
- **C-21a** Layout of a metric:
  - Title: upper-left corner, regular text.
  - Subtitle: under the title, smaller text in a subdued color.
  - Icon: upper-right corner, optional.
  - Value: lower-right corner, large bold text. The unit follows in smaller text: "188.5 KB/s".
  - Extra: directly above the value, right-aligned, small text with a bold number: "Total
    1878.9 MB".
  - Background: plain, a status color, a progress bar or a trend.
- **C-22** The title and the subtitle must tell exactly what the value is. Be specific, but short.
  Long text and long exact numbers make a metric useless.
- **C-23** Show only the necessary digits. Show the size, not the exact value. Example: "3.4 M €"
  instead of "3,364,726 €". Show exact values in a table.
- **C-24** A metric can have one decoration in the background: a progress bar or a trend line. Do
  not show both.
- **C-24a** Put a vertical progress bar at the left edge of the metric. Put a horizontal progress bar
  at the lower edge. Show a trend as a light gray area or light gray bars behind the text.
- **C-25** A progress bar always starts at zero. If you need a different reference, show the
  difference from the reference. Example: the change from the last year. The user must see
  immediately what the bar means, because it has no scale.
- **C-26** If the value can be negative, add a visual signal, for example an icon. A sign alone
  ("−320 €") is not this signal: a negative value also has an arrow that points down (CR-4). Put
  the arrow in the extra, before its text. Elastic Charts draws `extra.icon` only in a badge
  (`badgeColor`): a neutral extra has the arrow as the first character of its text.
- **C-26a** A change against a different period is neutral: show a sign, an arrow and a text, for
  example "+120 € zum 1.–7. November". Do not give it a status color: more or less is not good or
  bad by itself (CR-4, A-10, AP-2). Only a comparison with a budget or a target has a status color
  and a status text, for example the badge "Über Budget" (HS-3).
- **C-27** A trend line uses 50 % of the metric height at maximum. The highest value touches the
  vertical center. A trend line gives context, not exact information. For an exact trend, use a
  line chart.
- **C-27a** The trend of a metric has no tooltip, as a sparkline (C-20). The text of the metric
  gives the context. Known limit of Elastic Charts: the library renders the title of each metric
  as an `h2` and has no prop for the level (D-32). Do not change the level with custom CSS or DOM
  code. Give the heading of a row of metrics the level above the metrics.
- **C-28** Metrics can be in a row, in a column or in a grid. In a row, you can align the progress
  bars vertically for comparison. In a column, align them horizontally.
- **C-29** Make the metric large enough. When it is small, it hides the subtitle and other
  secondary elements first. The title and the value always stay. A metric card in a grid is
  140 px high (`Chart` with `size={{ height: 140 }}`, PT-19).
- **C-30** If the value cannot be calculated, show "N/A" (German: "k. A."). If the filter removes
  the metric completely, show an empty area.
- **C-31** If the value uses a different period or filter than the page, tell this in the subtitle
  or the unit text.
- **C-31a** A period that holds the running month is not complete. Apply C-22 and C-31 to it:
  1. A value of such a period names the last booked day in the subtitle: "Gebucht bis
     7. Dezember 2026" (F-8).
  2. An average counts only complete months. The subtitle names them: "Durchschnitt
     September–November 2026". Without a complete month, the value is "k. A." (C-30).
  3. A comparison of the running month with a different month compares the same days: "zum
     1.–7. November".
- **C-32** Alternatives: use a bar chart when many values have the same scale (for example
  percentages). Use a table to sort values and show detail. Use a text panel for a long
  explanation.

### Bullet chart (value against a target)

- **C-33** Use a bullet chart to show one value against a range and a target. It gives more detail
  than a metric.
- **C-34** Layout: the title in bold text and the subtitle under it on the left side. The value in
  large bold text on the right side. If there is a target, write it after the value: "483 / 150".
  Under the header: a dark bar for the value on light bands for the ranges, with a vertical mark
  for the target. Under the bar: the scale with ticks from zero.
- **C-35** Put many bullet charts in one panel as rows. When the panel becomes too small, change
  them to metrics (D-30).
