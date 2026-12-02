# Supabase database CA

`supabase-ca.crt` is public certificate authority material, not a credential. It is the production CA published by [Supabase's dashboard configuration](https://github.com/supabase/supabase/blob/master/apps/studio/hooks/custom-content/custom-content.json):

`https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`

Its SHA-256 certificate fingerprint is `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`.

The hosted configuration points `DATABASE_SSL_CA_PATH` at this file from the server working directory. Hostname and certificate verification remain enabled. Replace it only after verifying a published Supabase CA rotation; do not disable TLS verification to bypass certificate errors.
