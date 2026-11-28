# MA V4.14.27 strict regression PASS

Workflow: Build V4.14.27 MA opt-in and migration DEV mirrors
Run ID: 46204080392
Tested SHA: 7acc1cec394210657f1042ccac79a774a1269aea
Branch: feature/v4.14-monitored-areas

Every MA-020, MA-021 and MA-022 command in the regression shell returned exit code 0; set -e -o pipefail prevents hidden failures.
The canonical build and distribution mirrors are committed separately in this job.
