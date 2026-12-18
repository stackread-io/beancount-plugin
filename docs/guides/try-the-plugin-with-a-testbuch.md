# Try the plugin with a Testbuch

Try the commands of the plugin on a Testbuch before you enter your own data. The Testbuch is a
book with made-up example data for a small business. Its account names and texts are German.

## Before you start

- Learn: [The book](../learn.md#the-book) and
  [Location of your data](../learn.md#location-of-your-data).
- The plugin is installed. See the [quick start](../quick-start/claude-desktop.md).
- You do not need your own book. If you have one, it does not change. The Testbuch gets its own
  folder.

## Steps

1. If you have your own book, type [`/beancount:location`](../reference/commands/location.md).
   Write down the folder that Claude shows. You need it to go back to your own book.
2. Type [`/beancount:onboarding`](../reference/commands/onboarding.md). Claude asks:
   „Womit beginnst du?“ Select „Testbuch ansehen“.

   Claude puts the Testbuch into the folder `~/.beancount/demo-small-business`. To use a
   different folder, write its full path to Claude after the answer.
3. Read the answer of Claude. It shows the folder and the number of transactions of the
   Testbuch. The dates of the Testbuch end with the last full month.
4. Claude asks: „Möchtest du in der App weitermachen?“ Select „App im Browser öffnen“ to see the
   Testbuch in the app "Haushaltsbuch", or „Im Chat bleiben“.
5. Try the commands on the Testbuch:

   | Command | What you see |
   | --- | --- |
   | [`/beancount:status`](../reference/commands/status.md) | The net worth and the recent changes of the Testbuch. |
   | [`/beancount:report`](../reference/commands/report.md) | The Testbuch on a page in the browser. With `excel`: an Excel workbook. |
   | [`/beancount:assess`](../reference/commands/assess.md) | Trends and gaps in the Testbuch. |

6. Go back to your own book. Select the line that fits:

   | Your own book | Command |
   | --- | --- |
   | It is in the default folder `~/.beancount/main`, or you have no book yet | `/beancount:location default` |
   | It is in a different folder | `/beancount:location`, a space, and the folder from step 1, for example `/beancount:location /Users/<you>/Documents/Beancount` or `/beancount:location C:\Users\<you>\Documents\Beancount` |

## Result

After step 2, the plugin works with the Testbuch. Each command uses the Testbuch until you go
back in step 6.

After step 6, [`/beancount:location`](../reference/commands/location.md) shows the folder of your
own book. Each command uses your own book again. If you have no book yet, Claude offers to create
one with [`/beancount:onboarding`](../reference/commands/onboarding.md). The Testbuch stays in
its folder.

Details for the curious: Claude uses the MCP tool
[`create_demo_book`](../reference/mcp-tools.md#create_demo_book).
