import { useCallback, useEffect, useState } from "react";
import { getUsuarios } from "@/api/usuarios";
import { ROLES } from "@/auth/roles";

export function useChoferes(){
    const[choferes, setChoferes] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    const refetch = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const data = await getUsuarios(ROLES.CHOFER)
            setChoferes(data)
        } catch (err){
            setError(err)
        } finally{
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        refetch()
    }, [refetch])
    return { choferes, loading, error, refetch}
}