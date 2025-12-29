FROM python:3.10-slim

WORKDIR /app

# ������˴��루compose �����ʵʱ���£�
COPY ruoyi-vue-flask-master/ /app/

# ��װ����
# װ
RUN pip install --no-cache-dir -r bin/requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

ENV PYTHONUNBUFFERED=1

# ������ˣ������޸Ķ˿ڣ��� compose ��ӳ��
CMD ["waitress-serve", "--listen=0.0.0.0:9001", "owl_admin.app:app"]
