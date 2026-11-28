# MA V4.14.27 strict regression PASS

Workflow: Build V4.14.27 MA opt-in and migration DEV mirrors
Run ID: 46204166353
Tested SHA: 2ab9d289c2f6475c6937662240d8ea8ac737e141
Branch: feature/v4.14-monitored-areas

Every MA-020, MA-021 and MA-022 command in the regression shell returned exit code 0; set -e -o pipefail prevents hidden failures.
The canonical build and distribution mirrors are committed separately in this job.
