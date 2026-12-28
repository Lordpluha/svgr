# Releasing

Packages go to npmjs.com and to GitHub Packages, as public packages of the account `lordpluha` on both. GitHub requires
the scope to match the owner.

## Release

Work is merged into `develop`. `master` holds only released code.

1. With each change to a package, run `pnpm changeset` and commit the generated file.
2. Run the **[release] Cut Release PR** workflow. It applies the changesets, runs all checks and opens
   `chore(release): vX.Y.Z` into `master`. With `dry_run` it only prints the result.
3. Merge it. **[release] Publish** publishes to GitHub Packages, creates the tag and the GitHub Release, then
   publishes to npmjs.com.
4. Merge the back-merge pull request into `develop`. The next cut is refused until you do.

Merge the pull requests of steps 3 and 4 with a merge commit, not a squash.

The rules of `master` and `develop` require green checks. GitHub does not run them for a pull request that a workflow has
opened. Close the pull request and open it again: CI then runs in your name. Starting CI from the workflow does not help,
because the rules do not count a run that does not belong to the pull request.

All packages share one version, which is also the version in the root `package.json`. If publishing fails,
re-run the workflow: published versions are skipped, and the tag is created last.

The cut workflow needs *Settings, Actions, General, Allow GitHub Actions to create and approve pull requests*.

## npmjs.com

The workflow signs in to npmjs.com as a [trusted publisher](https://docs.npmjs.com/trusted-publishers/), so there is no
token to store. npm allows that only for packages that exist. **A new package** therefore needs a person once, after its
release:

```sh
git switch --detach vX.Y.Z && pnpm install
node scripts/publish-npm.mjs --dry-run
node scripts/publish-npm.mjs
```

The script skips what is already published. Until then the workflow warns about the package and goes on.

Then name the workflow as the publisher. **Do this shortly before the next release**: npm deletes the setting if nothing
is published with it within two days.

```sh
npm trust github <package> --file release_publish.yml --repo Lordpluha/svgr --allow-publish
```
