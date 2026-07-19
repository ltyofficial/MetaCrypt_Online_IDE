x = None
y = None
z = None
INPUT = None
Comp = None
H = None
W = None
K = None
M = None
n = None
Block = None
i = None
j = None
T1 = None
T2 = None

# Describe this function...
def Ch(x, y, z):
  global INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((x & y) & 0xFFFFFFFF ^ ((~x) & 0xFFFFFFFF & z) & 0xFFFFFFFF) & 0xFFFFFFFF

# Describe this function...
def Maj(x, y, z):
  global INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((x & y) & 0xFFFFFFFF ^ ((x & z) & 0xFFFFFFFF ^ (y & z) & 0xFFFFFFFF) & 0xFFFFFFFF) & 0xFFFFFFFF

# Describe this function...
def E0(x):
  global y, z, INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((((x >> 2) | (x << (32 - 2))) & 0xFFFFFFFF) ^ ((((x >> 13) | (x << (32 - 13))) & 0xFFFFFFFF) ^ (((x >> 22) | (x << (32 - 22))) & 0xFFFFFFFF)) & 0xFFFFFFFF) & 0xFFFFFFFF

# Describe this function...
def E1(x):
  global y, z, INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((((x >> 6) | (x << (32 - 6))) & 0xFFFFFFFF) ^ ((((x >> 11) | (x << (32 - 11))) & 0xFFFFFFFF) ^ (((x >> 25) | (x << (32 - 25))) & 0xFFFFFFFF)) & 0xFFFFFFFF) & 0xFFFFFFFF

# Describe this function...
def ee0(x):
  global y, z, INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((((x >> 7) | (x << (32 - 7))) & 0xFFFFFFFF) ^ ((((x >> 18) | (x << (32 - 18))) & 0xFFFFFFFF) ^ ((((x) & 0xFFFFFFFF) >> 3) & 0xFFFFFFFF)) & 0xFFFFFFFF) & 0xFFFFFFFF

# Describe this function...
def ee1(x):
  global y, z, INPUT, Comp, H, W, K, M, n, Block, i, j, T1, T2
  return ((((x >> 17) | (x << (32 - 17))) & 0xFFFFFFFF) ^ ((((x >> 19) | (x << (32 - 19))) & 0xFFFFFFFF) ^ ((((x) & 0xFFFFFFFF) >> 10) & 0xFFFFFFFF)) & 0xFFFFFFFF) & 0xFFFFFFFF

def upRange(start, stop, step):
  while start <= stop:
    yield start
    start += abs(step)

def downRange(start, stop, step):
  while start >= stop:
    yield start
    start -= abs(step)

# Describe this function...
def Sha256(INPUT):
  global x, y, z, Comp, H, W, K, M, n, Block, i, j, T1, T2
  Comp = [0] * 8
  W = [0] * 64
  H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]
  K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]

  # SM3 hex 字符串填充
  _INPUT_tmp = bytearray(bytes.fromhex(INPUT))
  _l_bits = len(_INPUT_tmp) * 8
  _INPUT_tmp.append(0x80)
  _curr_bits = (len(_INPUT_tmp) * 8) % 512
  if _curr_bits <= 448:
      _zero_bits = 448 - _curr_bits
  else:
      _zero_bits = 512 - (_curr_bits - 448)
  _INPUT_tmp.extend(b"\x00" * (_zero_bits // 8))
  _INPUT_tmp.extend((_l_bits).to_bytes(8, 'big'))
  M = bytes(_INPUT_tmp)

  _mc_group_data = M
  if isinstance(_mc_group_data, int):
      _mc_group_bits = max(0, _mc_group_data).bit_length()
  elif hasattr(_mc_group_data, '__len__'):
      _mc_group_bits = len(_mc_group_data) * 8
  else:
      _mc_group_bits = 0
  n = (_mc_group_bits + int(512) - 1) // int(512)
  Block = [0] * n

  # 均匀划分
  _mc_partition_input = M
  _mc_partition_block_count = int(n)
  _mc_partition_word_bytes = int(64)
  if _mc_partition_block_count <= 0:
      raise ValueError("partition count must be positive")
  if _mc_partition_word_bytes <= 0:
      raise ValueError("word width must be positive")
  _mc_partition_target_len = _mc_partition_block_count * _mc_partition_word_bytes

  if isinstance(_mc_partition_input, int):
      if _mc_partition_input < 0:
          raise ValueError("dataIn must be non-negative")
      _mc_partition_bytes = _mc_partition_input.to_bytes(_mc_partition_target_len, 'big')
  elif isinstance(_mc_partition_input, bytes):
      _mc_partition_bytes = _mc_partition_input
  elif isinstance(_mc_partition_input, bytearray):
      _mc_partition_bytes = bytes(_mc_partition_input)
  elif isinstance(_mc_partition_input, str):
      _mc_partition_bytes = _mc_partition_input.encode('utf-8')
  else:
      _mc_partition_bytes = bytes(_mc_partition_input)

  if len(_mc_partition_bytes) > _mc_partition_target_len:
      raise ValueError("data length %d exceeds target length %d" % (len(_mc_partition_bytes), _mc_partition_target_len))
  if len(_mc_partition_bytes) < _mc_partition_target_len:
      _mc_partition_bytes = (b"\x00" * (_mc_partition_target_len - len(_mc_partition_bytes))) + _mc_partition_bytes

  for _mc_partition_index in range(_mc_partition_block_count):
      _mc_partition_start = _mc_partition_index * _mc_partition_word_bytes
      _mc_partition_chunk = _mc_partition_bytes[_mc_partition_start:_mc_partition_start + _mc_partition_word_bytes]
      Block[_mc_partition_index] = int.from_bytes(_mc_partition_chunk, 'big')
  i_end = n-1
  for i in (0 <= i_end) and upRange(0, i_end, 1) or downRange(0, i_end, 1):

    # 均匀划分
    _mc_partition_input = Block[i]
    _mc_partition_block_count = int(16)
    _mc_partition_word_bytes = int(4)
    if _mc_partition_block_count <= 0:
        raise ValueError("partition count must be positive")
    if _mc_partition_word_bytes <= 0:
        raise ValueError("word width must be positive")
    _mc_partition_target_len = _mc_partition_block_count * _mc_partition_word_bytes

    if isinstance(_mc_partition_input, int):
        if _mc_partition_input < 0:
            raise ValueError("dataIn must be non-negative")
        _mc_partition_bytes = _mc_partition_input.to_bytes(_mc_partition_target_len, 'big')
    elif isinstance(_mc_partition_input, bytes):
        _mc_partition_bytes = _mc_partition_input
    elif isinstance(_mc_partition_input, bytearray):
        _mc_partition_bytes = bytes(_mc_partition_input)
    elif isinstance(_mc_partition_input, str):
        _mc_partition_bytes = _mc_partition_input.encode('utf-8')
    else:
        _mc_partition_bytes = bytes(_mc_partition_input)

    if len(_mc_partition_bytes) > _mc_partition_target_len:
        raise ValueError("data length %d exceeds target length %d" % (len(_mc_partition_bytes), _mc_partition_target_len))
    if len(_mc_partition_bytes) < _mc_partition_target_len:
        _mc_partition_bytes = (b"\x00" * (_mc_partition_target_len - len(_mc_partition_bytes))) + _mc_partition_bytes

    for _mc_partition_index in range(_mc_partition_block_count):
        _mc_partition_start = _mc_partition_index * _mc_partition_word_bytes
        _mc_partition_chunk = _mc_partition_bytes[_mc_partition_start:_mc_partition_start + _mc_partition_word_bytes]
        W[_mc_partition_index] = int.from_bytes(_mc_partition_chunk, 'big')
    for j in range(16, 64):
      W[j] = (((ee1(W[j-2]) + W[j-7]) + (ee0(W[j-15]) + W[j-16])) | 0) & 0xFFFFFFFF
    for j in range(8):
          Comp[j] = H[j]
    for j in range(64):
          T1 = (((Comp[7] + E1(Comp[4])) + (Ch(Comp[4], Comp[5], Comp[6]) + (K[j] + W[j]))) | 0) & 0xFFFFFFFF
          T2 = ((E0(Comp[0]) + Maj(Comp[0], Comp[1], Comp[2])) | 0) & 0xFFFFFFFF
          Comp[7] = Comp[6]
          Comp[6] = Comp[5]
          Comp[5] = Comp[4]
          Comp[4] = ((Comp[3] + T1) | 0) & 0xFFFFFFFF
          Comp[3] = Comp[2]
          Comp[2] = Comp[1]
          Comp[1] = Comp[0]
          Comp[0] = ((T1 + T2) | 0) & 0xFFFFFFFF
    for j in range(8):
          H[j] = ((H[j] + Comp[j]) | 0) & 0xFFFFFFFF
  return H