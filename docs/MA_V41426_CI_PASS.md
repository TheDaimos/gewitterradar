# MA V4.14.27 strict regression PASS

Workflow: Build V4.14.27 MA opt-in and migration DEV mirrors
Run ID: 46199226036
Tested SHA: 8d5ea73c8e06c307040916e0ca41f54416bf4982
Branch: feature/v4.14-monitored-areas

Every MA-020, MA-021 and MA-022 command in the regression shell returned exit code 0; set -e -o pipefail prevents hidden failures.
The canonical build and distribution mirrors are committed separately in this job.
