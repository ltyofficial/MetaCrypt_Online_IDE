<template>
  <div class="register">
    <el-form ref="registerRef" :model="registerForm" :rules="registerRules" class="register-form">
      <h3 class="title">Create Account</h3>
      <el-form-item prop="email">
        <el-input 
          v-model="registerForm.email" 
          type="text" 
          size="large" 
          auto-complete="off" 
          placeholder="Email"
        >
          <template #prefix><svg-icon icon-class="email" class="el-input__icon input-icon" /></template>
        </el-input>
      </el-form-item>
      <el-form-item prop="password">
        <el-input
          v-model="registerForm.password"
          :type="passwordType"
          size="large" 
          auto-complete="off"
          placeholder="Password"
          @keyup.enter="handleRegister"
        >
          <template #prefix><svg-icon icon-class="password" class="el-input__icon input-icon" /></template>
          <template #suffix>
            <span
              @mousedown="showPassword"
              @mouseup="hidePassword"
              @mouseleave="hidePassword"
              style="cursor: pointer;"
            >
              <svg-icon :icon-class="passwordType === 'password' ? 'eye' : 'eye-open'" />
            </span>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item prop="confirmPassword">
        <el-input
          v-model="registerForm.confirmPassword"
          :type="confirmPasswordType"
          size="large" 
          auto-complete="off"
          placeholder="Confirm Password"
          @keyup.enter="handleRegister"
        >
          <template #prefix><svg-icon icon-class="password" class="el-input__icon input-icon" /></template>
          <template #suffix>
            <span
              @mousedown="showConfirmPassword"
              @mouseup="hideConfirmPassword"
              @mouseleave="hideConfirmPassword"
              style="cursor: pointer;"
            >
              <svg-icon :icon-class="confirmPasswordType === 'password' ? 'eye' : 'eye-open'" />
            </span>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item prop="code" v-if="captchaEnabled">
        <el-input
          size="large" 
          v-model="registerForm.code"
          auto-complete="off"
          placeholder="Captcha"
          style="width: 63%"
          @keyup.enter="handleRegister"
        >
          <template #prefix><svg-icon icon-class="validCode" class="el-input__icon input-icon" /></template>
        </el-input>
        <div class="register-code">
          <img :src="codeUrl" @click="getCode" class="register-code-img"/>
        </div>
      </el-form-item>
      <el-form-item style="width:100%;">
        <el-button
          :loading="loading"
          size="large" 
          type="primary"
          style="width:100%;"
          @click.prevent="handleRegister"
        >
          <span v-if="!loading">Register</span>
          <span v-else>Registering...</span>
        </el-button>
        <div style="float: right;">
          <router-link class="link-type" :to="'/login'">Back to Login</router-link>
        </div>
      </el-form-item>
    </el-form>
    <!-- Footer -->
    <div class="el-register-footer">
      <span>Copyright © 2025 MetaCrypt. All Rights Reserved.</span>
    </div>
  </div>
</template>

<script setup>
import { ElMessageBox } from "element-plus"
import { getCodeImg, register } from "@/api/login"

const title = import.meta.env.VITE_APP_TITLE
const router = useRouter()
const { proxy } = getCurrentInstance()

const registerForm = ref({
  username: "",
  email: "",
  password: "",
  confirmPassword: "",
  code: "",
  uuid: ""
})

const equalToPassword = (rule, value, callback) => {
  if (registerForm.value.password !== value) {
    callback(new Error("The two passwords do not match"))
  } else {
    callback()
  }
}

const registerRules = {
  email: [
    { required: true, trigger: "blur", message: "Please enter your email" },
    { type: "email", message: "Please enter a valid email address", trigger: ["blur", "change"] }
  ],
  password: [
    { required: true, trigger: "blur", message: "Please enter your password" },
    { min: 5, max: 20, message: "Password length must be between 5 and 20 characters", trigger: "blur" },
    { pattern: /^[^<>"'|\\]+$/, message: "Password cannot contain invalid characters: < > \" ' \\ |", trigger: "blur" }
  ],
  confirmPassword: [
    { required: true, trigger: "blur", message: "Please confirm your password" },
    { required: true, validator: equalToPassword, trigger: "blur" }
  ],
  code: [{ required: true, trigger: "change", message: "Please enter the captcha" }]
}

const codeUrl = ref("")
const loading = ref(false)
const captchaEnabled = ref(true)

const passwordType = ref("password")
const confirmPasswordType = ref("password")

function showPassword() {
  passwordType.value = "text"
}

function hidePassword() {
  passwordType.value = "password"
}

function showConfirmPassword() {
  confirmPasswordType.value = "text"
}

function hideConfirmPassword() {
  confirmPasswordType.value = "password"
}

function handleRegister() {
  proxy.$refs.registerRef.validate(valid => {
    if (valid) {
      loading.value = true
      registerForm.value.username = registerForm.value.email
      register(registerForm.value).then(res => {
        const email = registerForm.value.email
        ElMessageBox.alert("<font color='red'>恭喜你，您的账号 " + email + " 注册成功！</font>", "系统提示", {
          dangerouslyUseHTMLString: true,
          type: "success",
        }).then(() => {
          router.push("/login")
        }).catch(() => {})
      }).catch(() => {
        loading.value = false
        if (captchaEnabled) {
          getCode()
        }
      })
    }
  })
}

function getCode() {
  getCodeImg().then(res => {
    captchaEnabled.value = res.captchaEnabled === undefined ? true : res.captchaEnabled
    if (captchaEnabled.value) {
      codeUrl.value = "data:image/gif;base64," + res.img
      registerForm.value.uuid = res.uuid
    }
  })
}

getCode()
</script>

<style lang='scss' scoped>
.register {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  background-image: url("../assets/images/login-background.jpg");
  background-size: cover;
}
.title {
  margin: 0px auto 30px auto;
  text-align: center;
  color: #333;
  font-size: 24px;
}

.register-form {
  border-radius: 6px;
  background: #ffffff;
  width: 400px;
  padding: 25px 25px 5px 25px;
  .el-input {
    height: 40px;
    input {
      height: 40px;
    }
  }
  .input-icon {
    height: 39px;
    width: 14px;
    margin-left: 0px;
  }
}
.register-tip {
  font-size: 13px;
  text-align: center;
  color: #bfbfbf;
}
.register-code {
  width: 33%;
  height: 40px;
  float: right;
  img {
    cursor: pointer;
    vertical-align: middle;
  }
}
.el-register-footer {
  height: 40px;
  line-height: 40px;
  position: fixed;
  bottom: 0;
  width: 100%;
  text-align: center;
  color: #fff;
  font-family: Arial;
  font-size: 12px;
  letter-spacing: 1px;
}
.register-code-img {
  height: 40px;
  padding-left: 12px;
}
</style>
