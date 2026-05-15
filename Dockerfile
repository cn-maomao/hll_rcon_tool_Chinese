FROM python:3.12-slim

WORKDIR /code
ARG APT_MIRROR=mirrors.aliyun.com
ARG GITHUB_PROXY
ARG PIP_MIRROR=https://pypi.tuna.tsinghua.edu.cn/simple
ARG PIP_TRUSTED_HOST=pypi.tuna.tsinghua.edu.cn
RUN if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
        sed -i "s|deb.debian.org|${APT_MIRROR}|g; s|security.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list.d/debian.sources; \
    elif [ -f /etc/apt/sources.list ]; then \
        sed -i "s|deb.debian.org|${APT_MIRROR}|g; s|security.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list; \
    fi && \
    apt-get update -y && apt-get install -y cron logrotate git procps
COPY requirements.txt .
# Save Docker container disk space since the cache is useless there
# and don't generate .pyc
RUN cp requirements.txt /tmp/requirements.docker.txt && \
    if [ -n "$GITHUB_PROXY" ]; then sed -i "s|git+https://github\\.com/|git+${GITHUB_PROXY}/https://github.com/|g" /tmp/requirements.docker.txt; fi && \
    (pip install -r /tmp/requirements.docker.txt --no-compile --no-cache-dir -i "$PIP_MIRROR" --trusted-host "$PIP_TRUSTED_HOST" || \
     pip install -r /tmp/requirements.docker.txt --no-compile --no-cache-dir) && \
    rm -f /tmp/requirements.docker.txt
RUN (pip install gunicorn daphne supervisor --no-compile --no-cache-dir -i "$PIP_MIRROR" --trusted-host "$PIP_TRUSTED_HOST" || \
     pip install gunicorn daphne supervisor --no-compile --no-cache-dir)
COPY . .
ENV PYTHONPATH=/code/
RUN sed -i 's/\r$//' entrypoint.sh manage.py rconweb/manage.py
RUN chmod +x entrypoint.sh
RUN chmod +x manage.py
RUN chmod +x rconweb/manage.py
ENV LOGGING_FILENAME=startup.log

ENTRYPOINT [ "/code/entrypoint.sh" ]
