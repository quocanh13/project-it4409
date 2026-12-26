import './frames.css'
import './auth.css'
import { ApiError, api, errorText, type User } from '../network/api'
import { element } from './dom'

type Mode = 'login' | 'register'
type FieldName = 'username' | 'displayName' | 'password'

/** The field an error is about; the others (wrong password, too many attempts, no database...) are about the form. */
const ERROR_FIELD: Record<string, FieldName> = {
    USERNAME_TAKEN: 'username',
    INVALID_USERNAME: 'username',
    INVALID_DISPLAY_NAME: 'displayName',
    INVALID_PASSWORD: 'password'
}

/** A field: its label (the input's accessible name), the input, and the error about it. */
function field(label: string, input: HTMLInputElement) {
    const wrap = element('div', 'auth-field')
    const text = element('label', 'auth-label-wrap')
    text.append(element('span', 'auth-label', label), input)
    const error = element('p', 'auth-error')
    error.setAttribute('role', 'alert')
    error.id = `auth-error-${input.name}`
    error.hidden = true
    wrap.append(text, error)
    return { wrap, error }
}

/**
 * Logging in or creating an account, over the page (a modal <dialog>: Esc closes it, focus stays inside).
 * Resolves with the signed-in user, or null when closed without.
 */
export function openAuthDialog(mode: Mode): Promise<User | null> {
    return new Promise(resolve => {
        const dialog = element('dialog', 'auth-dialog')
        dialog.dataset.gameUi = 'auth'
        dialog.setAttribute('aria-labelledby', 'auth-title')
        const title = element('h2', 'auth-title')
        title.id = 'auth-title'
        const tabs = element('div', 'auth-tabs')
        tabs.setAttribute('role', 'tablist')
        const loginTab = element('button', 'auth-tab', 'Đăng nhập')
        const registerTab = element('button', 'auth-tab', 'Đăng ký')
        for (const tab of [loginTab, registerTab]) { tab.type = 'button'; tab.setAttribute('role', 'tab') }
        tabs.append(loginTab, registerTab)

        const form = element('form', 'auth-form')
        const inputs = {
            username: element('input', 'auth-input'),
            displayName: element('input', 'auth-input'),
            password: element('input', 'auth-input')
        }
        Object.assign(inputs.username, { name: 'username', autocomplete: 'username', required: true, maxLength: 20, spellcheck: false })
        Object.assign(inputs.displayName, { name: 'displayName', autocomplete: 'nickname', maxLength: 24, placeholder: 'Mặc định là tên đăng nhập' })
        // No minLength: the server's answer says what is wrong with the password, next to the field.
        Object.assign(inputs.password, { name: 'password', type: 'password', required: true, maxLength: 72 })
        const fields = {
            username: field('Tên đăng nhập', inputs.username),
            displayName: field('Tên hiển thị', inputs.displayName),
            password: field('Mật khẩu', inputs.password)
        }
        const formError = element('p', 'auth-error')
        formError.setAttribute('role', 'alert')
        formError.hidden = true
        const cancel = element('button', 'auth-button', 'Đóng')
        cancel.type = 'button'
        const submit = element('button', 'auth-button auth-button-primary')
        submit.type = 'submit'
        const actions = element('div', 'auth-actions')
        actions.append(cancel, submit)
        form.append(fields.username.wrap, fields.displayName.wrap, fields.password.wrap, formError, actions)

        const clearErrors = () => {
            formError.hidden = true
            for (const name of Object.keys(fields) as FieldName[]) {
                fields[name].error.hidden = true
                inputs[name].removeAttribute('aria-invalid')
                inputs[name].removeAttribute('aria-describedby')
            }
        }
        let current = mode
        const show = (next: Mode) => {
            current = next
            title.textContent = next === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'
            submit.textContent = next === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'
            loginTab.setAttribute('aria-selected', String(next === 'login'))
            registerTab.setAttribute('aria-selected', String(next === 'register'))
            fields.displayName.wrap.hidden = next === 'login'
            inputs.password.autocomplete = next === 'login' ? 'current-password' : 'new-password'
            clearErrors()
        }
        loginTab.onclick = () => show('login')
        registerTab.onclick = () => show('register')

        let result: User | null = null
        cancel.onclick = () => dialog.close()
        dialog.addEventListener('close', () => { dialog.remove(); resolve(result) })
        form.onsubmit = async event => {
            event.preventDefault()
            submit.disabled = true
            clearErrors()
            try {
                result = current === 'login'
                    ? await api.login(inputs.username.value.trim(), inputs.password.value)
                    : await api.register(inputs.username.value.trim(), inputs.password.value, inputs.displayName.value.trim() || undefined)
                dialog.close()
            }
            catch (failure) {
                const name = failure instanceof ApiError ? ERROR_FIELD[failure.code] : undefined
                if (name) {
                    fields[name].error.textContent = errorText(failure)
                    fields[name].error.hidden = false
                    inputs[name].setAttribute('aria-invalid', 'true')
                    inputs[name].setAttribute('aria-describedby', fields[name].error.id)
                    inputs[name].focus()
                }
                else {
                    formError.textContent = errorText(failure)
                    formError.hidden = false
                    inputs.password.select()
                }
            }
            finally { submit.disabled = false }
        }

        dialog.append(title, tabs, form)
        document.body.append(dialog)
        show(mode)
        dialog.showModal()
        inputs.username.focus()
    })
}
