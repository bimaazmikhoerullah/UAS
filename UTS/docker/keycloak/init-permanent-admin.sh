#!/usr/bin/env bash
set -euo pipefail

KCADM=/opt/keycloak/bin/kcadm.sh
SERVER="${KEYCLOAK_URL:-http://keycloak:8080}"

BOOTSTRAP_USER="${KEYCLOAK_BOOTSTRAP_ADMIN:-bootstrap-admin}"
BOOTSTRAP_PASSWORD="${KEYCLOAK_BOOTSTRAP_ADMIN_PASSWORD:-bootstrap123}"
PERMANENT_USER="${KEYCLOAK_PERMANENT_ADMIN:-admin}"
PERMANENT_PASSWORD="${KEYCLOAK_PERMANENT_ADMIN_PASSWORD:-admin}"

REALM="${KEYCLOAK_REALM:-warung}"
DEMO_USER="${KEYCLOAK_DEMO_USER:-admin}"
DEMO_PASSWORD="${KEYCLOAK_DEMO_PASSWORD:-admin123}"
DEMO_EMAIL="${KEYCLOAK_DEMO_EMAIL:-admin@warungpos.id}"

authenticated=0

# Prefer the permanent admin; fall back to the temporary bootstrap admin.
if "$KCADM" config credentials \
    --server "$SERVER" \
    --realm master \
    --user "$PERMANENT_USER" \
    --password "$PERMANENT_PASSWORD" >/dev/null 2>&1; then
    authenticated=1
fi

if [ "$authenticated" -ne 1 ]; then
    for i in $(seq 1 60); do
        if "$KCADM" config credentials \
            --server "$SERVER" \
            --realm master \
            --user "$BOOTSTRAP_USER" \
            --password "$BOOTSTRAP_PASSWORD" >/dev/null 2>&1; then
            authenticated=1
            break
        fi

        echo "Waiting for Keycloak bootstrap admin (${i}/60)..."
        sleep 3
    done
fi

if [ "$authenticated" -ne 1 ]; then
    echo "Could not authenticate as bootstrap admin '$BOOTSTRAP_USER' or permanent admin '$PERMANENT_USER'." >&2
    exit 1
fi

PERMANENT_LINE=$("$KCADM" get users -r master \
    -q username="$PERMANENT_USER" \
    --fields id,username \
    --format csv --noquotes |
    grep -E ",${PERMANENT_USER}$" || true)

if [ -z "$PERMANENT_LINE" ]; then
    # Create the permanent admin account.
    "$KCADM" create users -r master \
        -s username="$PERMANENT_USER" \
        -s enabled=true \
        -s email="${PERMANENT_USER}@warung.local" \
        -s emailVerified=true >/dev/null

    "$KCADM" set-password -r master \
        --username "$PERMANENT_USER" \
        --new-password "$PERMANENT_PASSWORD" >/dev/null

    "$KCADM" add-roles -r master \
        --uusername "$PERMANENT_USER" \
        --rolename admin >/dev/null

    # Remove the temporary bootstrap admin (exact username match).
    BOOTSTRAP_ID=$("$KCADM" get users -r master \
        -q username="$BOOTSTRAP_USER" \
        --fields id,username \
        --format csv --noquotes |
        grep -E ",${BOOTSTRAP_USER}$" |
        cut -d, -f1)

    if [ -n "$BOOTSTRAP_ID" ]; then
        "$KCADM" delete "users/${BOOTSTRAP_ID}" -r master
    fi

    echo "Permanent admin '$PERMANENT_USER' is ready; temporary admin '$BOOTSTRAP_USER' removed."
else
    echo "Permanent admin '$PERMANENT_USER' already exists. Nothing to do."
fi

# Keep the demo account documented in the login UI available on every start,
# including existing volumes where the realm was imported before it existed.
if ! "$KCADM" get "realms/${REALM}" >/dev/null 2>&1; then
    echo "Realm '${REALM}' not found; skipping demo account seeding." >&2
    exit 0
fi

DEMO_ID=$("$KCADM" get users -r "$REALM" \
    -q username="$DEMO_USER" \
    --fields id,username \
    --format csv --noquotes |
    grep -E ",${DEMO_USER}$" |
    cut -d, -f1)

if [ -z "$DEMO_ID" ]; then
    "$KCADM" create users -r "$REALM" \
        -s username="$DEMO_USER" \
        -s email="$DEMO_EMAIL" \
        -s emailVerified=true \
        -s firstName=Admin \
        -s lastName=Warung \
        -s enabled=true >/dev/null

    DEMO_ID=$("$KCADM" get users -r "$REALM" \
        -q username="$DEMO_USER" \
        --fields id,username \
        --format csv --noquotes |
        grep -E ",${DEMO_USER}$" |
        cut -d, -f1)
fi

if [ -n "$DEMO_ID" ]; then
    "$KCADM" set-password -r "$REALM" \
        --userid "$DEMO_ID" \
        --new-password "$DEMO_PASSWORD" >/dev/null

    "$KCADM" add-roles -r "$REALM" \
        --uusername "$DEMO_USER" \
        --rolename admin >/dev/null 2>&1 || true

    echo "Demo account '${DEMO_USER}' in realm '${REALM}' is ready."
fi
