#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

echo '== PHP formatting check =='
vendor/bin/pint --dirty --format agent

echo '== Static analysis =='
composer run types:check

echo '== Frontend lint/check =='
npm run check

echo '== Frontend type check =='
npm run types:check

echo '== Pest test suite =='
sail artisan test --compact

echo 'All configured verification checks passed.'
