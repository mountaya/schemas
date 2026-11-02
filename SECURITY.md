# Security policy

## Reporting a vulnerability

Email **support@mountaya.com** with what you found, how to reproduce it, and what an
attacker gets out of it.

Please do not put a security report anywhere public, a commit message included. A public
report is a disclosure, and it is one before anyone has had a chance to fix the thing it
describes.

You will get an acknowledgement that a human has read it. If the report holds, you will
also get the fix version once there is one, and credit in the release notes unless you
would rather not have it.

## What is in scope

This repository is a description of the contract, not a running service and not a client.
What a report here is usually about is a document that describes the API wrongly in a way
that leads a caller into an unsafe implementation: a security scheme that understates what
a key must carry, an `x-pkey-scope` that names a weaker scope than the operation actually
enforces, a field documented as opaque that is not.

Very much wanted at the same address, and much more urgent: a flaw in the running Mountaya
API itself. That is not fixed by editing these files.

Out of scope here: a defect in a generated client. Report it against the SDK repository,
or against these documents if the generated shape is wrong because the description is,
which is where it usually is.

## Which versions get fixes

The contract tag in `VERSION` moves forward; there is no branch per tag. A correction ships
as the next tag, and the SDKs regenerate from it, so an upgrade is the fix.

## Safe harbour

Research the contract and the API in good faith and we will not pursue you for it, and will
say so to anyone who asks. Good faith means: only accounts and organizations you control,
no access to anyone else's data, no degradation of the service for other people, no social
engineering of our staff or customers, and a reasonable window to fix before you publish.

If you are unsure whether something is in bounds, ask first at the address above. A
question costs nothing and an assumption can cost both of us. If you follow this and
something still goes wrong, tell us; we would rather hear it from you.

There is no bug bounty. Credit in the release notes is what we can offer, and we do offer
it unless you would rather stay anonymous.

## Handling your report

We aim to confirm a report within a few working days and to ship a fix, or a concrete plan
with a date, within a few weeks of confirming it. A description defect ships as the next
contract tag, and the advisory names the operations affected.
