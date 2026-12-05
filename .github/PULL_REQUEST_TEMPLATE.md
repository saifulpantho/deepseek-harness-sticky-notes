# Pull request

## What does this change?

<!-- A short description of the change and the problem it solves. -->

Closes #

## Type of change

- [ ] Bug fix (a behaviour change that fixes a defect)
- [ ] New feature
- [ ] Documentation
- [ ] Maintenance (CI, tooling, refactor with no behaviour change)

## How was it verified?

<!-- Be specific. "Ran npm test" is good; "should work" is not. -->

- [ ] `npm test` passes
- [ ] I added or updated a test that fails without this change
- [ ] I exercised the change inside DSH (describe what you did below)

Notes:

## Checklist

- [ ] The change is focused on one concern
- [ ] No runtime dependency was added
- [ ] User-visible strings are added to both the English and Chinese tables
- [ ] No absolute paths, usernames, credentials, or personal note content are included
- [ ] `CHANGELOG.md` has an entry under **Unreleased**
- [ ] Any behaviour change to storage, the cap policy, or the approval gate is called out above

## Data-safety review

<!-- Delete this section if the change cannot touch stored data. -->

- [ ] Writes to the Master CSV still go through the atomic write path
- [ ] An empty, truncated, or unparseable file is not treated as "the user deleted everything"
- [ ] Deletes are still tombstones
- [ ] AI-initiated mutations still honour the approval setting
