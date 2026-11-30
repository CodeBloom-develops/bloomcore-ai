# Deploy BloomCore AI on Oracle Cloud Infrastructure (OCI)

This is a proposed Linux VM deployment, not a verified OCI installation. OCI account verification, free shape availability, storage and network charges vary. Do not upgrade to paid billing merely to follow this guide. Windows TTS is not available on Linux; optional local models depend on VM resources.

## 1. Create and secure a VM

In your own OCI console, open Compute → Instances → Create instance. Select an Ubuntu LTS image, an eligible Always Free shape if available, a persistent boot volume within your free allowance, and a VCN/subnet with connectivity suitable for your intended access. For an internet-accessible VM, assign a public IP. Upload your SSH **public** key, never the private key. Keep the private key in a password-protected local key store. Allow inbound TCP 22 from your own public IP/CIDR only. Do not open port 8017, Ollama 11434 or LibreTranslate 5000. For HTTPS later, allow TCP 443 and optionally 80 for certificate issuance/redirects, both in OCI network rules and VM firewall. Do not flush the OCI firewall; see official guides below. Check the estimate before provisioning.

From your PC, substitute your key path and VM IP (Ubuntu image username `ubuntu`):

```sh
ssh -i YOUR_PRIVATE_KEY_PATH ubuntu@YOUR_VM_IP
```

Confirm SSH host fingerprint using OCI's trusted console before accepting. For a private VM use OCI Bastion or a suitable private network route instead.

## 2. Install runtime and source

On the VM as a non-root user:

```sh
sudo apt update
sudo apt upgrade
sudo apt install git curl ca-certificates python3-venv
```

Install a supported Node.js LTS >=22.16 from https://nodejs.org/en/download (e.g. the official nvm installation instructions there; then `nvm install 22`). Verify the runtime and locate it for systemd:

```sh
node --version
command -v node
git clone YOUR_REPOSITORY_HTTPS_URL ~/bloomcore-ai
cd ~/bloomcore-ai
umask 077
npm run setup
chmod 600 .env
npm test
```

If using an archive, transfer the clean source ZIP over SSH instead, then extract into `~/bloomcore-ai`. Do not transfer Windows node_modules or model caches; do not embed a GitHub access token in the URL. Open `.env` privately with `nano .env`; configure your own provider secrets and verify free eligibility before enabling cloud. Save the console password and engine key securely. Keep `DASHBOARD_ORIGIN` empty for initial SSH tunnel testing. Use `PORT=8017`. Do not copy a live Windows `.env` blindly (paths differ). If migrating, see step 5 before issuing new production app keys.

## 3. Start persistently using systemd

Create `/etc/systemd/system/bloomcore.service` with `sudo nano` (replace `/home/ubuntu` and `NODE_ABSOLUTE_PATH` with actual values from `pwd` and `command -v node`; use the absolute node executable, not `npm` or a shell alias):

```ini
[Unit]
Description=BloomCore AI private gateway
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/bloomcore-ai
ExecStart=NODE_ABSOLUTE_PATH --env-file=.env --experimental-strip-types src/adapters/node.ts
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now bloomcore
sudo systemctl status bloomcore --no-pager
curl http://127.0.0.1:8017/health
npm run verify:console
npm run verify:keys
```

If the service fails, inspect `sudo journalctl -u bloomcore -n 50 --no-pager` privately. Verify `.env` and executable permissions; do not post logs containing credentials. `sudo systemctl restart bloomcore` applies config changes. Keep the application directory and `.runtime` on persistent disk, back them up privately.

From your PC, a private tunnel allows browser testing before setting up a domain:

```sh
ssh -i YOUR_PRIVATE_KEY_PATH -N -L 8017:127.0.0.1:8017 ubuntu@YOUR_VM_IP
```

Use a free local port 8017 (stop your local server first), then visit `http://127.0.0.1:8017/`. SSH encrypts the tunnel. The VM serves the login form, not your laptop's provider processes.

## 4. Add HTTPS for your other applications

For a permanent public network endpoint, configure a domain or subdomain you control (example `api.example.com`) with DNS A record to the VM public IPv4, and AAAA only if working IPv6 is configured. Review DNS/domain costs separately. Configure VM and OCI firewall to allow TCP 80/443 as required by your TLS setup. Do not open 8017 externally. Install Caddy using the official Ubuntu/Debian instructions at https://caddyserver.com/docs/install (choose a supported package). Configure `/etc/caddy/Caddyfile`:

```caddyfile
api.example.com {
    reverse_proxy 127.0.0.1:8017
}
```

Set `DASHBOARD_ORIGIN=https://api.example.com` in `.env` (exact origin, no trailing slash). Restart BloomCore and validate/reload Caddy:

```sh
sudo systemctl restart bloomcore
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
curl https://api.example.com/health
BLOOM_VERIFY_URL=https://api.example.com npm run verify:console
BLOOM_VERIFY_URL=https://api.example.com npm run verify:keys
```

Use the real hostname, not the example. HTTPS is required for internet use; the console cookie is Secure when this origin is set. Check anonymous access from a private browser, password login, sign out and scoped bearer API access. If TLS fails, check DNS, firewall and Caddy logs; do not disable certificate verification. For cloud inference, once quotas and account status are confirmed, use `BLOOM_VERIFY_URL=https://api.example.com npm run verify -- cloud --confirm-free`. Node local services are optional and must be installed on the VM independently; see README. A small VM may not support large models. There is no production high-availability or multi-instance registry sync in this version.

## 5. Migrate an existing Cloudflare registry

Keep your existing Worker active while preparing Oracle. Use the existing source installation and its hosted engine key. Set `BLOOM_VERIFY_URL` to the exact trusted HTTPS Worker origin and run `npm run registry -- export` (file `.runtime/registry-backup.json`, never overwritten). Verify source credentials and preserve a private backup. Transfer the registry file using SSH/SFTP; for example, create `.runtime` on the VM, then from the original PC project directory:

```sh
scp -i YOUR_PRIVATE_KEY_PATH .runtime/registry-backup.json ubuntu@YOUR_VM_IP:~/bloomcore-ai/.runtime/registry-backup.json
```

On the VM stop the service, ensure the target registry is clean and no test app keys remain, and protect the backup:

```sh
cd ~/bloomcore-ai
sudo systemctl stop bloomcore
chmod 600 .runtime/registry-backup.json
npm run registry -- import-local --server-stopped
sudo systemctl start bloomcore
```

The import merges matching IDs and rejects conflicting entries; it does not replay revocations. For a real cutover, freeze key management changes at the source, take a final export, verify the target exactly matches it (including absence of revoked IDs), and test a previously generated hosted app key from a trusted app backend. If keys changed after rehearsal, rebuild a clean target registry from the final export, not an additive merge into stale records. Provider secrets, console password and admin credentials must be provisioned separately. Application permissions carry over unchanged, so cloud-only keys stay cloud-only. Quota counters do not migrate. Coordinate provider quotas so two live gateways cannot independently exceed the upstream limits. Change app backend base URLs (or controlled DNS) only after verification. Retain the old service for a controlled rollback but reconcile any registry changes before sending traffic back. Never delete storage or revoke keys merely to migrate. See [key manager](KEY-MANAGER.md).

## Official references

- OCI create instance: https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/launchinginstance.htm
- OCI SSH: https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/connect-to-linux-instance.htm
- OCI security: https://docs.oracle.com/en-us/iaas/Content/Security/Reference/compute_security.htm
- OCI firewall guidance: https://docs.oracle.com/en-us/iaas/Content/Compute/References/bestpracticescompute.htm
- Caddy HTTPS: https://caddyserver.com/docs/automatic-https
