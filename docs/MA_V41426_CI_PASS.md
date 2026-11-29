# MA V4.14.29 strict regression PASS

Workflow: Build V4.14.29 MA opt-in and migration DEV mirrors
Run ID: 46207069621
Tested SHA: 4934d67fb495824f0c706a32447ce37a682b1b50
Branch: feature/v4.14-monitored-areas

Every MA-020, MA-021 and MA-022 command in the regression shell returned exit code 0; set -e -o pipefail prevents hidden failures.
The canonical build and distribution mirrors are committed separately in this job.
