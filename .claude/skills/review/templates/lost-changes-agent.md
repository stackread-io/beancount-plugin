# Prompt of the lost-changes sub-agent

The skill [`review`](../SKILL.md) fills in this prompt in the mode "lost changes". Replace these
slots: `<owner/repo>`, `<merge>`. The sub-agent finds `<merge-base>`. Keep the other `<…>` of the
output format. Give the sub-agent only the text below the line.

---

You check the merge commit `<merge>` of the repository `<owner/repo>` for lost changes. A lost
change is a change of a parent that the merge result does not contain. You did not make the
merge.

The parents:

- first parent `<merge>^1`: the branch that received the merge, for example the spec branch;
- second parent `<merge>^2`: the merged branch, for example `main`.

Do these steps:

1. Find the merge base: `git merge-base <merge>^1 <merge>^2`. Call it `<merge-base>`.
2. List the changes of each parent:
   - `git diff <merge-base> <merge>^2`: the changes of the second parent (`main`);
   - `git diff <merge-base> <merge>^1`: the changes of the first parent.
3. Compare each parent with the merge result:
   - `git diff <merge>^2 <merge>`: each hunk here must be a change of the first parent from
     step 2. A hunk that removes or changes a line that the second parent added or changed is a
     lost change of the second parent;
   - `git diff <merge>^1 <merge>`: each hunk here must be a change of the second parent from
     step 2. A hunk that removes or changes a line that the first parent added or changed is a
     lost change of the first parent.
4. Read the resolutions of the conflicts: `git show --remerge-diff <merge>`. Check each resolved
   conflict for a lost change of one side.
5. For a file that one parent renamed: check that the merge result has the change of the other
   parent at the new path. For a file that one parent deleted: report each change of the other
   parent to it.

Check the changes of the second parent (`main`) first. Report only lost changes that you can
show in the diff. Give one line for each lost change, in this format:

```
- must | lost-change | <file>:<line> | parent <1|2>, commit <sha of the change> | <the lost change> | <repair>
```

When you find no lost change, give the line `- none` and the commands that you ran. Change no
file.
