# MA V4.14.28 strict regression PASS

Workflow: Build V4.14.28 MA opt-in and migration DEV mirrors
Run ID: 46204343485
Tested SHA: 97f54a2efc70b3db9df0192dcab246f3a152731d
Branch: feature/v4.14-monitored-areas

Every MA-020, MA-021 and MA-022 command in the regression shell returned exit code 0; set -e -o pipefail prevents hidden failures.
The canonical build and distribution mirrors are committed separately in this job.
