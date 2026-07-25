import { api } from "./client";

// sin rol lista todos, con el rol me permite filtrar 
export function getUsuarios(rol){
    const query = rol ? `?rol=${encodeURIComponent(rol)}` : ''
    return api.get(`/usuarios/${query}`)
}

// POST de creacion de usuario
export function crearUsuario(data){
    return api.post(`/usuarios/`, data)
}

// obtiene un usuario en especifico
export function getUsuario(id){
    return api.get(`/usuarios/${id}`)
}

// PATCH  me permitira cambiar en especifico los campos requeridos
export function editarUsuario(id, cambios){
    return api.patch(`/usuarios/${id}`, cambios)
}

// delete en esta ocacion me permitira desactivar el usuario
export function desactivarUsuario(id){
    return api.delete(`/usuarios/${id}`)
}

export function reactivarUsuario(id){
    return editarUsuario(id, {activo: true})
}

// Este post me permitira cambiar la clave del chofer respecto a una nueva que se requiera implementar
export function resetPassword(id, password){
    return api.post(`/usuarios/${id}/password`, {password})
}