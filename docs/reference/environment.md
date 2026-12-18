# Environment variables

The plugin reads two environment variables and sets one variable of Beancount. You do not need
them for normal use.

## `BEANCOUNT_BOOK`

Overrides the saved directory of the book. This variable is for developers.

| Value | Meaning | Default |
| --- | --- | --- |
| The full path of a directory | The directory of the book. `~` is expanded. | Not set |

The plugin uses the first available value in this sequence:

1. The variable `BEANCOUNT_BOOK`.
2. The directory that you saved with [`/beancount:location`](commands/location.md) or
   [`/beancount:onboarding`](commands/onboarding.md).
3. The default directory `~/.beancount/main`.

Set the variable before you start the Claude desktop app. You can also set it in the `env` block
of the plugin file `.mcp.json`.

On macOS or Linux:

```bash
export BEANCOUNT_BOOK=~/finance/books
```

On Windows (the setting applies to new terminals):

```powershell
setx BEANCOUNT_BOOK "D:\finance\books"
```

While the variable is set, [`set_book_location`](mcp-tools.md#set_book_location) and
[`create_book`](mcp-tools.md#create_book) save a directory, but the tools still use the
variable. Their result warns you. Remove the variable and restart the application to use the
saved directory. To see the directory that the plugin uses, ask Claude "where is my book?".
Claude uses [`book_location`](mcp-tools.md#book_location).

Concept: [Location of your data](../learn.md#location-of-your-data)

## `BEANCOUNT_UI_NO_BROWSER`

If it is set, [`open_ui`](mcp-tools.md#open_ui) does not open the browser. The tool still starts
the local web server and returns the address of the page. This variable is for developers and
for automatic tests.

| Value | Meaning | Default |
| --- | --- | --- |
| Any value that is not empty, also `0` | `open_ui` does not open the browser. Its result has `opened` `false`. | Not set |

Set the variable before you start the Claude desktop app. You can also set it in the `env` block
of the plugin file `.mcp.json`.

Concept: [Where the plugin works](../learn.md#where-the-plugin-works)

## `BEANCOUNT_DISABLE_LOAD_CACHE`

A variable of Beancount. If it is set, Beancount does not use its load cache
(`.main.beancount.picklecache`). The plugin sets it to `1` for each check of a write:
`bean-check` and the check of the postings. Thus, the check always reads the current files of
the book, also in a copied or restored book directory.

| Value | Meaning | Default |
| --- | --- | --- |
| Any value, also `0` | Beancount does not use the load cache. | Not set |

Queries and reports keep the cache: on a large book they are faster with it. If you set the
variable yourself before you start the application, all reads also run without the cache. They
give the same results, but they are slower on a large book. Git ignores the cache file
(`*.picklecache` in the `.gitignore` of the book).

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)
